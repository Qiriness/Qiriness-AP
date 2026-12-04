import assert from 'node:assert/strict';
import test from 'node:test';

import { buildFresh } from '../check-baseline.mjs';

/**
 * The Customers panel's SQL (01_customer_insights.sql) on a fresh build
 * (PGlite): one population (no €0, fully refunded, cancelled or marketplace
 * orders), new against returning, cohorts that only count customers old
 * enough, mutually exclusive segments, acquisition quality by first order,
 * and product loyalty. Dates are relative to now(), as the maturity rule is.
 */
test('customer insights: one population, cohorts that wait, segments that do not overlap', async () => {
  const db = await buildFresh();
  const q = async (text, params) => (await db.query(text, params)).rows;
  const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString();
  const wall = (days) => ago(days).slice(0, 19).replace('T', ' ');
  try {
    const [{ id: shop }] = await q(`insert into shops (shop_domain) values ('cx.test') returning id`);
    for (const c of ['A', 'B', 'C', 'D', 'E', 'F', 'G']) {
      await q(`insert into customers (shop_id, shopify_customer_id) values ($1, $2)`, [shop, c]);
    }
    let n = 0;
    const order = async (customer, days, total, extra = {}) => {
      n += 1;
      const [{ id }] = await q(
        `insert into orders (shop_id, shopify_order_id, legacy_resource_id, name, shopify_customer_id, sales_channel_handle, total_price, total_refunded, processed_at, cancelled_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
        [shop, `gid://shopify/Order/${n}`, extra.legacy ?? String(n), `#${n}`, customer, extra.channel ?? 'web', total, extra.refunded ?? 0, ago(days), extra.cancelled ? ago(days) : null]
      );
      for (const [i, product] of (extra.products ?? []).entries()) {
        await q(`insert into order_lines (order_id, shop_id, line_index, product_id, title, discounted_total) values ($1, $2, $3, $4, $5, '10')`, [id, shop, i, product, product]);
      }
      return id;
    };
    await order('A', 400, 100, { legacy: 'a1', products: ['P1'] });
    await order('A', 350, 50, { legacy: 'a2', products: ['P1'] });
    await order('A', 10, 80);
    await order('B', 20, 60, { legacy: 'b1', products: ['P2'] });
    await order('B', 5, 99, { cancelled: true });
    await order('C', 200, 0); // a free sample: not a purchase
    await order('C', 15, 40);
    await order('D', 500, 30);
    await order('E', 300, 100, { legacy: 'e1', products: ['P1', 'P2'] });
    await order('E', 200, 100);
    await order('F', 5, 70, { channel: 'amazon' });
    await order('G', 100, 50, { refunded: 50 }); // fully refunded: not a purchase
    await order('G', 12, 70);
    const NOT = ['amazon'];

    const [split] = await q(`select * from insights_customer_split($1, $2, $3, 'UTC', null, null, $4)`, [shop, wall(30), wall(-1), NOT]);
    assert.deepEqual(
      [split.customers, split.new_customers, split.returning_customers, Number(split.new_revenue), Number(split.returning_revenue)].map(Number),
      [4, 3, 1, 170, 80]
    );

    const [cohort] = await q(`select * from insights_customer_cohorts($1, $2, $3, 'UTC', null, array[30,60,90,180], 365, null, $4)`, [shop, wall(450), wall(0), NOT]);
    assert.equal(Number(cohort.customers), 5, 'A, E, B, C, G first bought in the window (D before it)');
    assert.deepEqual(cohort.eligible.map(Number), [2, 2, 2, 2], 'only A and E are old enough for any window');
    assert.deepEqual(cohort.repeaters.map(Number), [0, 1, 1, 2], 'A came back at 50 days, E at 100');
    assert.equal(Number(cohort.ltv_customers), 1);
    assert.equal(Number(cohort.ltv_revenue), 150, "A's first year: 100 + 50, not the order 390 days later");

    const segments = Object.fromEntries(
      (await q(`select * from insights_customer_segments($1, $2, $3, 'UTC', 120, 365, 200, 1, 24, null, $4)`, [shop, wall(30), wall(-1), NOT])).map((r) => [r.segment, Number(r.customers)])
    );
    assert.deepEqual(segments, { vip: 1, at_risk: 1, lapsed: 1, one_time: 3 }, 'A is VIP (and only VIP); E at risk; D lapsed; B, C, G once');

    const quality = Object.fromEntries(
      (await q(`select * from insights_customer_acquisition_quality($1, $2, $3, 90, 365, null, $4)`, [shop, ['a1', 'e1', 'b1', 'a2'], ['google', 'meta', 'meta', 'email'], NOT])).map((r) => [
        r.grp,
        [r.customers, r.repeat_eligible, r.repeaters, r.ltv_customers, r.ltv_revenue].map(Number)
      ])
    );
    assert.deepEqual(quality, { google: [1, 1, 1, 1, 150], meta: [2, 1, 0, 0, 0] }, 'a2 is not a first order and counts nowhere');

    const products = Object.fromEntries(
      (await q(`select * from insights_first_product_repeat($1, $2, $3, 'UTC', 90, 1, 10, null, $4)`, [shop, wall(450), wall(0), NOT])).map((r) => [
        r.product_id,
        [r.cohort, r.repeaters, r.same_product].map(Number)
      ])
    );
    assert.deepEqual(products, { P1: [2, 1, 1], P2: [1, 0, 0] }, 'B bought P2 first but is too recent to count');
  } finally {
    await db.close();
  }
});
