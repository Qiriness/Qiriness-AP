import assert from 'node:assert/strict';
import test from 'node:test';

import {
  SOURCES,
  cohortCell,
  firstOrderSources,
  firstOrdersQuery,
  foldSources,
  maturedWindow,
  qualityWindow,
  shiftWindow,
  sourceOf,
  sourcesQuery,
  trendWindow
} from './customer-insights.mjs';

// Row shapes as ShopifyQL returned them on 2026-12-04.
const row = (channel, type, source = null, medium = null, extra = {}) => ({
  referring_channel: channel,
  traffic_type: type,
  utm_source: source,
  utm_medium: medium,
  ...extra
});

test('sources: the ad platforms on paid clicks only, organic apart, unattributed never folded into direct', () => {
  assert.equal(sourceOf(row('facebook', 'paid', 'facebook', 'paid_social')), 'meta');
  assert.equal(sourceOf(row('instagram', 'organic')), 'organic');
  assert.equal(sourceOf(row('google', 'paid', 'google', 'cpc')), 'google');
  assert.equal(sourceOf(row('google', 'organic')), 'organic');
  assert.equal(sourceOf(row('bing', 'paid', 'bing', 'cpc')), 'other');
  assert.equal(sourceOf(row('klaviyo', 'paid', 'Klaviyo', 'email')), 'email');
  assert.equal(sourceOf(row('direct', 'direct')), 'direct');
  assert.equal(sourceOf(row('marionnaud', 'organic')), 'referral');
  assert.equal(sourceOf(row(null, null)), 'unattributed');
  for (const s of ['meta', 'google', 'organic', 'email', 'direct', 'referral', 'other', 'unattributed']) assert.ok(SOURCES.includes(s));
});

test('foldSources: new counts new customers, returning counts orders; other sales channels are dropped', () => {
  const rows = [
    row('google', 'organic', null, null, { sales_channel: 'Online Store', new_or_returning_customer: 'New', new_customers__first_click: '3', orders__first_click: '3', net_sales__first_click: '300' }),
    row('google', 'organic', null, null, { sales_channel: 'Online Store', new_or_returning_customer: 'Returning', new_customers__first_click: '0', orders__first_click: '2', net_sales__first_click: '150.5' }),
    row(null, null, null, null, { sales_channel: 'Amazon', new_or_returning_customer: 'New', new_customers__first_click: '9', net_sales__first_click: '900' })
  ];
  const folded = foldSources(rows, (r) => r.sales_channel === 'Online Store');
  const organic = folded.find((f) => f.source === 'organic');
  assert.deepEqual(organic, { source: 'organic', newCount: 3, newRevenue: 300, returningCount: 2, returningRevenue: 150.5 });
  assert.equal(folded.find((f) => f.source === 'unattributed').newCount, 0);
  assert.equal(folded.length, SOURCES.length);
});

test('firstOrderSources: one entry per order, first source kept, other channels dropped', () => {
  const rows = [
    row('google', 'paid', 'google', 'cpc', { order_id: '11', sales_channel: 'Online Store' }),
    row('direct', 'direct', null, null, { order_id: '11', sales_channel: 'Online Store' }),
    row(null, null, null, null, { order_id: '12', sales_channel: 'Online Store' }),
    row(null, null, null, null, { order_id: '13', sales_channel: 'Amazon' })
  ];
  assert.deepEqual(firstOrderSources(rows, (r) => r.sales_channel === 'Online Store'), { ids: ['11', '12'], groups: ['google', 'unattributed'] });
});

test('windows: a lagged cohort never runs past now − days', () => {
  assert.deepEqual(shiftWindow({ from: '2026-11-04T00:00:00', to: '2026-12-04T00:00:00' }, 90), {
    from: '2026-08-06T00:00:00',
    to: '2026-09-05T00:00:00'
  });
  // The range ends tomorrow (the current day is included): the cohort ends 90 days before NOW.
  const range = { from: '2026-11-05T00:00:00', to: '2026-12-05T00:00:00', now: '2026-12-04T14:00:00' };
  assert.deepEqual(maturedWindow(range, 90), { from: '2026-08-07T00:00:00', to: '2026-09-05T14:00:00' });
  assert.deepEqual(qualityWindow(range, 90), { from: '2025-09-05T14:00:00', to: '2026-09-05T14:00:00' });
});

test('trendWindow: twelve months at least, the range when longer', () => {
  assert.deepEqual(trendWindow({ from: '2026-11-05T00:00:00', to: '2026-12-05T00:00:00' }), {
    from: '2026-01-01T00:00:00',
    to: '2027-01-01T00:00:00'
  });
  assert.deepEqual(trendWindow({ from: '2024-05-01T00:00:00', to: '2026-12-01T00:00:00' }), {
    from: '2024-05-01T00:00:00',
    to: '2026-12-01T00:00:00'
  });
});

test('cohortCell: complete only when every customer had the window; none old enough is no rate', () => {
  assert.deepEqual(cohortCell(100, 100, 12), { state: 'complete', rate: 0.12, eligible: 100, repeaters: 12 });
  assert.equal(cohortCell(100, 40, 4).state, 'partial');
  assert.deepEqual(cohortCell(100, 0, 0), { state: 'pending', rate: null, eligible: 0, repeaters: 0 });
  assert.equal(cohortCell(0, 0, 0).state, 'pending');
});

test('queries: the model is applied, the first-orders read is limited and filtered to new customers', () => {
  const range = { from: '2026-11-01T00:00:00', to: '2026-12-01T00:00:00' };
  assert.match(sourcesQuery(range, 'first'), /GROUP BY sales_channel, new_or_returning_customer, referring_channel.* SINCE 2026-11-01 UNTIL 2026-11-30 WITH FIRST_CLICK_ATTRIBUTION$/);
  assert.match(sourcesQuery(range, 'nonsense'), /WITH LAST_NON_DIRECT_CLICK_ATTRIBUTION$/);
  assert.match(firstOrdersQuery(range, 'lndc'), /GROUP BY sales_channel, order_id, .* WHERE new_or_returning_customer = 'New' .* LIMIT 10000$/);
});
