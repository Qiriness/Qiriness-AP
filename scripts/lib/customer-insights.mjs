/**
 * The Customers panel's judgements, pure and isomorphic: where a customer came
 * from, which windows a cohort is read over, and when a cohort is old enough
 * to be read at all. SQL does the counting (01_customer_insights.sql); every
 * threshold it is given is named here, once.
 *
 * Why each is what it is: DECISIONS.md § Insights → « The Customers panel,
 * redesigned: one population, cohorts that wait ».
 */

import { classifyTraffic, providerOf } from './marketing-channels.mjs';
import { fromKey, step, toKey, truncate } from './insights-range.mjs';
import { rangeClause } from './storefront-analytics.mjs';
import { ATTRIBUTION_MODELS, parseAttributionModel } from './storefront-marketing.mjs';

// --- thresholds -----------------------------------------------------------------

/** « Repeat purchase rate »: a second order within this many days of the first. */
export const REPEAT_DAYS = 90;

/** « Customer LTV »: net revenue within this many days of the first order. */
export const LTV_DAYS = 365;

/** The retention heatmap's columns: cumulative second-purchase rate at each. */
export const COHORT_WINDOWS = Object.freeze([30, 60, 90, 180]);

/**
 * Segment recency, in days. ACTIVE: the measured repurchase interval of this
 * catalogue is 10–20 weeks (creams), so a repeat customer last seen within
 * 120 days is still inside one cycle. LAPSED: a year without an order.
 * Another shop would set these differently; they are the defaults.
 */
export const SEGMENT_DAYS = Object.freeze({ active: 120, lapsed: 365 });

/** Segments in display order. SQL decides membership in the order the comment there gives. */
export const SEGMENTS = Object.freeze(['vip', 'active_repeat', 'one_time', 'at_risk', 'lapsed']);

/** Product loyalty: products first bought by fewer customers than this are not ranked. */
export const PRODUCT_MIN_COHORT = 20;
/** Product loyalty: how many ranked products are read (the card shows the first few, expandable). */
export const PRODUCT_LIMIT = 30;

/** The retention heatmap and the evolution chart show at least this many months. */
export const TREND_MONTHS = 12;

// --- acquisition sources ----------------------------------------------------------

/**
 * The buckets the source chart draws, in order. Meta and Google are the two
 * ad platforms (paid clicks only); organic search and social are « organic »;
 * affiliates sit with referrals; any other paid medium is « other ».
 * `unattributed` is an order Shopify could tie to no visit (no consent, an
 * app, a draft): drawn apart, never folded into direct.
 */
export const SOURCES = Object.freeze(['meta', 'google', 'organic', 'email', 'direct', 'referral', 'other', 'unattributed']);

/** The source bucket of one ShopifyQL `sales` row (or session row). */
export function sourceOf(row = {}) {
  const group = classifyTraffic(row);
  const provider = providerOf(row, group);
  if (provider === 'meta_ads') return 'meta';
  if (provider === 'google_ads') return 'google';
  switch (group) {
    case 'organic_search':
    case 'organic_social':
      return 'organic';
    case 'email':
      return 'email';
    case 'direct':
      return 'direct';
    case 'referral':
    case 'affiliate':
      return 'referral';
    case 'unknown':
      return 'unattributed';
    default:
      return 'other';
  }
}

const num = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** A ShopifyQL metric whatever attribution suffix it carries. */
function metric(row, name) {
  if (row[name] !== undefined) return num(row[name]);
  for (const [key, value] of Object.entries(row)) if (key.startsWith(`${name}__`)) return num(value);
  return 0;
}

/**
 * Attributed own-store sales per source, split by Shopify's new / returning
 * flag. « New » counts new customers (one order each), « returning » counts
 * orders. `keep` drops rows of other sales channels (marketplaces).
 *
 * @param {Record<string, unknown>[]} rows
 * @param {(row: Record<string, unknown>) => boolean} [keep]
 */
export function foldSources(rows = [], keep = () => true) {
  const out = new Map(SOURCES.map((s) => [s, { newCount: 0, newRevenue: 0, returningCount: 0, returningRevenue: 0 }]));
  for (const row of rows) {
    if (!keep(row)) continue;
    const acc = out.get(sourceOf(row));
    const kind = String(row.new_or_returning_customer ?? '').toLowerCase();
    if (kind === 'new') {
      acc.newCount += metric(row, 'new_customers') || metric(row, 'orders');
      acc.newRevenue += metric(row, 'net_sales');
    } else if (kind === 'returning') {
      acc.returningCount += metric(row, 'orders');
      acc.returningRevenue += metric(row, 'net_sales');
    }
  }
  return SOURCES.map((source) => ({ source, ...out.get(source) }));
}

/**
 * First orders and their source, as the two parallel arrays the SQL takes.
 * An order seen twice (a return booked on a later day is its own row) keeps
 * its first source.
 *
 * @param {Record<string, unknown>[]} rows
 * @param {(row: Record<string, unknown>) => boolean} [keep]
 */
export function firstOrderSources(rows = [], keep = () => true) {
  const seen = new Map();
  for (const row of rows) {
    if (!keep(row)) continue;
    const id = row.order_id === null || row.order_id === undefined ? '' : String(row.order_id);
    if (!id || seen.has(id)) continue;
    seen.set(id, sourceOf(row));
  }
  return { ids: [...seen.keys()], groups: [...seen.values()] };
}

// --- ShopifyQL ----------------------------------------------------------------------

const CHANNEL_DIMENSIONS = 'referring_channel, traffic_type, utm_source, utm_medium';

/**
 * Attributed sales per channel, new against returning (Shopify's flag), for
 * one window and model. Grouped by `sales_channel` so the caller keeps the
 * store's own channels.
 *
 * @param {{ from: string, to: string }} range
 * @param {string} [model]
 */
export function sourcesQuery(range, model) {
  const m = ATTRIBUTION_MODELS[parseAttributionModel(model)];
  return `FROM sales SHOW net_sales, orders, new_customers GROUP BY sales_channel, new_or_returning_customer, ${CHANNEL_DIMENSIONS} ${rangeClause(range)} WITH ${m}_ATTRIBUTION`;
}

/**
 * Every new customer's order in a window with the channel it is attributed
 * to: the acquisition source per customer. Measured 2026-12-04: twelve months
 * is ~4,000 rows, inside the limit.
 *
 * @param {{ from: string, to: string }} range
 * @param {string} [model]
 */
export function firstOrdersQuery(range, model) {
  const m = ATTRIBUTION_MODELS[parseAttributionModel(model)];
  return `FROM sales SHOW net_sales, orders GROUP BY sales_channel, order_id, ${CHANNEL_DIMENSIONS} WHERE new_or_returning_customer = 'New' ${rangeClause(range)} WITH ${m}_ATTRIBUTION LIMIT ${FIRST_ORDERS_LIMIT}`;
}

/** Rows a first-orders query may return; at the limit the result is a floor and says so. */
export const FIRST_ORDERS_LIMIT = 10000;

// --- windows ----------------------------------------------------------------------

/**
 * A window moved back by whole days. Wall-clock keys in, wall-clock keys out.
 *
 * @param {{ from: string, to: string }} window
 * @param {number} days
 */
export function shiftWindow(window, days) {
  return {
    from: toKey(step(fromKey(window.from), 'day', -days)),
    to: toKey(step(fromKey(window.to), 'day', -days))
  };
}

/**
 * The cohort a lagged KPI reads: customers whose first order fell in the
 * window `days` earlier, so every one of them has had `days` to come back.
 * Never later than `now − days`, however the range ends.
 *
 * @param {{ from: string, to: string, now: string }} range
 * @param {number} days
 */
export function maturedWindow(range, days) {
  const end = fromKey(range.to) < fromKey(range.now) ? range.to : range.now;
  return shiftWindow({ from: range.from, to: end }, days);
}

/**
 * The months the evolution chart and the heatmap draw: the range's months,
 * and never fewer than TREND_MONTHS ending with the month the range ends in.
 *
 * @param {{ from: string, to: string }} range
 * @param {number} [months]
 */
export function trendWindow(range, months = TREND_MONTHS) {
  const end = fromKey(range.to);
  const lastMonth = truncate(new Date(end.getTime() - 1000), 'month');
  const earliest = step(lastMonth, 'month', -(months - 1));
  const rangeStart = truncate(fromKey(range.from), 'month');
  const from = rangeStart < earliest ? rangeStart : earliest;
  return { from: toKey(from), to: toKey(step(lastMonth, 'month', 1)) };
}

/**
 * The fixed acquisition cohorts channel quality is read on: twelve months of
 * first orders, ending `days` before the range ends (or before now).
 *
 * @param {{ to: string, now: string }} range
 * @param {number} days
 */
export function qualityWindow(range, days) {
  const end = fromKey(range.to) < fromKey(range.now) ? fromKey(range.to) : fromKey(range.now);
  const to = step(end, 'day', -days);
  return { from: toKey(step(to, 'month', -12)), to: toKey(to) };
}

// --- cohort states -----------------------------------------------------------------

/**
 * One cohort read at one window.
 *   complete  every customer has had the window: the rate is final
 *   partial   some have: the rate is shown, flagged, and may still rise
 *   pending   none has: no rate
 *
 * @param {number} customers
 * @param {number} eligible
 * @param {number} repeaters
 * @returns {{ state: 'complete' | 'partial' | 'pending', rate: number | null, eligible: number, repeaters: number }}
 */
export function cohortCell(customers, eligible, repeaters) {
  if (!customers || !eligible) return { state: 'pending', rate: null, eligible: eligible || 0, repeaters: 0 };
  return {
    state: eligible >= customers ? 'complete' : 'partial',
    rate: repeaters / eligible,
    eligible,
    repeaters
  };
}

/** A rate, or null when there is no denominator. */
export function rateOf(part, whole) {
  return whole > 0 ? part / whole : null;
}
