/**
 * The redesigned Customers panel: who buys, whether they come back, from where.
 *
 * ONE POPULATION. Every figure is read through `customer_purchases`
 * (01_customer_insights.sql): own-store orders of a Shopify customer, not
 * cancelled, net value above zero. Marketplaces are left out whatever the
 * platform control says, because they mint one customer per order.
 *
 * COHORTS WAIT. A repeat rate or an LTV is only read on customers old enough
 * for it. The KPI tiles read a LAGGED cohort (customers first buying in the
 * same span, 90 or 365 days earlier); the heatmap marks cells still filling.
 *
 * Sources come from Shopify's attribution (ShopifyQL) and are read apart, in
 * `getCustomerSources`, so a slow Shopify answer never holds the rest.
 *
 * Server-only; see ./shared.ts for why nothing here pages rows.
 */

import {
  COHORT_WINDOWS,
  LTV_DAYS,
  PRODUCT_LIMIT,
  PRODUCT_MIN_COHORT,
  REPEAT_DAYS,
  SEGMENT_DAYS,
  SEGMENTS,
  SOURCES,
  TREND_MONTHS,
  cohortCell,
  firstOrderSources,
  firstOrdersQuery,
  FIRST_ORDERS_LIMIT,
  foldSources,
  maturedWindow,
  qualityWindow,
  rateOf,
  sourcesQuery,
  trendWindow,
} from "../../../../scripts/lib/customer-insights.mjs";
import {
  bucketCoverage,
  bucketKeys,
  bucketLabel,
  bucketTitle,
  fromKey,
  normaliseKey,
  step,
  toKey,
  truncate,
  wallClock,
} from "../../../../scripts/lib/insights-range.mjs";
import { SHOPIFY_PLATFORM } from "../../../../scripts/lib/marketplaces.mjs";
import { parseAttributionModel } from "../../../../scripts/lib/storefront-marketing.mjs";
import { supabaseRpc } from "../../../../scripts/lib/supabase-rest-client.mjs";
import { RPC } from "../../../../scripts/lib/tables.mjs";
import type {
  CohortFigure,
  CohortRow,
  CustomerInsights,
  CustomerSegmentId,
  CustomerSegments,
  CustomerSource,
  CustomerSources,
  CustomerSplit,
  CustomerTrendPoint,
  ProductLoyalty,
  SourceQuality,
  Window,
} from "../../customer-insights-types";
import type { AttributionModel } from "../../marketing-types";
import type { BucketState } from "../../types";
import { getVipRule } from "../vip-rule-cache";
import { rangeArgs, type InsightsContext } from "./context";
import { ordersCoverage } from "./orders";
import { previousCovered } from "./series";
import { callRpc, count, getSupabaseClient, num } from "./shared";
import { PRIORITY, shopifyql, type Row } from "./shopifyql";

type Rpc = Record<string, unknown>;

/** The own store's channels only: what every per-person figure reads. */
function people(ctx: InsightsContext) {
  const { channels, notChannels } = ctx.marketplaces.channelFilter(SHOPIFY_PLATFORM);
  return { p_channels: channels, p_not_channels: notChannels };
}

/**
 * A lagged cohort window clipped to the order history: before the first
 * synced order nobody can be called « new ». Null when nothing is left.
 */
function clipToHistory(ctx: InsightsContext, window: Window): Window | null {
  const start = ctx.freshness.ordersFrom ? toKey(wallClock(ctx.freshness.ordersFrom, ctx.tz)) : null;
  const from = start && start > window.from ? start : window.from;
  return from < window.to ? { from, to: window.to } : null;
}

export async function getCustomerInsights(ctx: InsightsContext): Promise<CustomerInsights> {
  const range = ctx.range;
  const coverage = ordersCoverage(ctx);
  const comparable = previousCovered(range, coverage);
  const previousRange = { ...range.previous, now: range.previous.to };

  const trend = trendWindow(range);
  const trendKeys = bucketKeys(fromKey(trend.from), fromKey(trend.to), "month") as string[];
  // The heatmap: the last TREND_MONTHS cohort months. Read twelve months more
  // so the LTV sparkline has cohorts a full year old.
  const heatFrom = toKey(step(fromKey(trend.to), "month", -TREND_MONTHS));
  const cohortsFrom = toKey(step(fromKey(heatFrom), "month", -TREND_MONTHS));

  const repeatNow = clipToHistory(ctx, maturedWindow(range, REPEAT_DAYS));
  const repeatBefore = comparable ? clipToHistory(ctx, maturedWindow(previousRange, REPEAT_DAYS)) : null;
  const ltvNow = clipToHistory(ctx, maturedWindow(range, LTV_DAYS));
  const ltvBefore = comparable ? clipToHistory(ctx, maturedWindow(previousRange, LTV_DAYS)) : null;
  // Product loyalty reads the heatmap's cohorts; SQL keeps only the old enough.
  const productWindow = { from: heatFrom, to: trend.to };

  const rule = await getVipRule(ctx.shopId);

  const cohortOne = (window: Window | null, days: number[]) =>
    window
      ? callRpc<Rpc>(RPC.INSIGHTS_CUSTOMER_COHORTS, { ...rangeArgs(ctx, window), ...people(ctx), p_grain: null, p_windows: days, p_ltv_days: LTV_DAYS }).then((r) => r[0] ?? null)
      : Promise.resolve(null);

  const [
    splitNow,
    splitBefore,
    splitMonths,
    cohortMonths,
    repeatNowRow,
    repeatBeforeRow,
    ltvNowRow,
    ltvBeforeRow,
    productBaselineRow,
    segmentRows,
    productRows,
  ] = await Promise.all([
    callRpc<Rpc>(RPC.INSIGHTS_CUSTOMER_SPLIT, { ...rangeArgs(ctx, range), ...people(ctx), p_grain: null }),
    comparable ? callRpc<Rpc>(RPC.INSIGHTS_CUSTOMER_SPLIT, { ...rangeArgs(ctx, range.previous), ...people(ctx), p_grain: null }) : Promise.resolve(null),
    callRpc<Rpc>(RPC.INSIGHTS_CUSTOMER_SPLIT, { ...rangeArgs(ctx, trend), ...people(ctx), p_grain: "month" }),
    callRpc<Rpc>(RPC.INSIGHTS_CUSTOMER_COHORTS, {
      ...rangeArgs(ctx, { from: cohortsFrom, to: trend.to }), ...people(ctx),
      p_grain: "month",
      p_windows: [...COHORT_WINDOWS],
      p_ltv_days: LTV_DAYS,
    }),
    cohortOne(repeatNow, [REPEAT_DAYS]),
    cohortOne(repeatBefore, [REPEAT_DAYS]),
    cohortOne(ltvNow, [REPEAT_DAYS]),
    cohortOne(ltvBefore, [REPEAT_DAYS]),
    cohortOne(productWindow, [REPEAT_DAYS]),
    callRpc<Rpc>(RPC.INSIGHTS_CUSTOMER_SEGMENTS, {
      ...rangeArgs(ctx, range), ...people(ctx),
      p_active_days: SEGMENT_DAYS.active,
      p_lapsed_days: SEGMENT_DAYS.lapsed,
      p_min_spend: rule?.minSpend ?? null,
      p_min_orders: rule?.minOrders ?? null,
      p_window_months: rule?.windowMonths ?? null,
    }),
    callRpc<Rpc>(RPC.INSIGHTS_FIRST_PRODUCT_REPEAT, {
      ...rangeArgs(ctx, productWindow), ...people(ctx),
      p_days: REPEAT_DAYS,
      p_min_cohort: PRODUCT_MIN_COHORT,
      p_limit: PRODUCT_LIMIT,
    }),
  ]);

  // --- trend
  const states = bucketCoverage({ tz: ctx.tz, now: range.now, to: trend.to, keys: trendKeys }, coverage) as BucketState[];
  const byMonth = new Map(splitMonths.map((row) => [normaliseKey(row.bucket), row]));
  const trendPoints: CustomerTrendPoint[] = trendKeys.map((key, i) => {
    const row = byMonth.get(key);
    return {
      key,
      label: bucketLabel(key, "month"),
      title: bucketTitle(key, "month"),
      state: states[i],
      newCustomers: count(row?.new_customers),
      returningCustomers: count(row?.returning_customers),
      newRevenue: count(row?.new_revenue),
      returningRevenue: count(row?.returning_revenue),
    };
  });

  // --- cohorts
  const cohortByMonth = new Map(cohortMonths.map((row) => [normaliseKey(row.bucket), row]));
  const cohortKeys = bucketKeys(fromKey(cohortsFrom), fromKey(trend.to), "month") as string[];
  const historyStart = ctx.freshness.ordersFrom ? toKey(truncate(wallClock(ctx.freshness.ordersFrom, ctx.tz), "month")) : null;
  const allCohorts: CohortRow[] = cohortKeys
    .filter((key) => !historyStart || key >= historyStart)
    .map((key) => {
      const row = cohortByMonth.get(key);
      const customers = count(row?.customers);
      const eligible = arrayOf(row?.eligible);
      const repeaters = arrayOf(row?.repeaters);
      const ltvCustomers = count(row?.ltv_customers);
      return {
        key,
        label: bucketLabel(key, "month"),
        title: bucketTitle(key, "month"),
        customers,
        cells: COHORT_WINDOWS.map((days, i) => ({ days, ...cohortCell(customers, eligible[i] ?? 0, repeaters[i] ?? 0) })),
        ltv: customers > 0 && ltvCustomers >= customers ? count(row?.ltv_revenue) / ltvCustomers : null,
      };
    });
  const repeatIndex = COHORT_WINDOWS.indexOf(REPEAT_DAYS);
  const repeatSpark = allCohorts
    .map((c) => c.cells[repeatIndex])
    .filter((cell) => cell?.state === "complete")
    .map((cell) => cell.rate as number)
    .slice(-TREND_MONTHS);
  const ltvSpark = allCohorts.filter((c) => c.ltv !== null).map((c) => c.ltv as number).slice(-TREND_MONTHS);

  // --- products
  const baselineEligible = arrayOf(productBaselineRow?.eligible)[0] ?? 0;
  const baselineRepeaters = arrayOf(productBaselineRow?.repeaters)[0] ?? 0;
  const products: ProductLoyalty = {
    rows: productRows.map((row) => {
      const cohort = count(row.cohort);
      const repeaters = count(row.repeaters);
      return {
        productId: String(row.product_id),
        title: String(row.title ?? row.product_id),
        cohort,
        repeaters,
        sameProduct: count(row.same_product),
        rate: cohort > 0 ? repeaters / cohort : 0,
      };
    }),
    baseline: rateOf(baselineRepeaters, baselineEligible),
    baselineCohort: baselineEligible,
    window: productWindow,
    days: REPEAT_DAYS,
    minCohort: PRODUCT_MIN_COHORT,
  };

  return {
    overview: {
      current: mapSplit(splitNow[0]),
      previous: splitBefore ? mapSplit(splitBefore[0]) : null,
      repeat: {
        current: repeatFigure(repeatNowRow, repeatNow),
        previous: comparable ? repeatFigure(repeatBeforeRow, repeatBefore) : null,
      },
      ltv: {
        current: ltvFigure(ltvNowRow, ltvNow),
        previous: comparable ? ltvFigure(ltvBeforeRow, ltvBefore) : null,
      },
    },
    trend: trendPoints,
    cohorts: allCohorts.filter((c) => c.key >= heatFrom),
    repeatSpark,
    ltvSpark,
    segments: mapSegments(segmentRows, Boolean(rule)),
    products,
    repeatDays: REPEAT_DAYS,
    ltvDays: LTV_DAYS,
    windows: [...COHORT_WINDOWS],
  };
}

// --- sources -----------------------------------------------------------------

/**
 * Where customers come from, by Shopify's attribution. Two reads:
 *  - the range's attributed sales, new against returning per channel: the
 *    NEW part is where customers were acquired, the RETURNING part is the
 *    channel that brought the later orders;
 *  - channel quality: every new customer's first order over twelve months,
 *    with its channel, joined in SQL to what that customer did next. Read on
 *    fixed twelve-month cohorts, not the range: a month splits into channels
 *    too small to compare.
 * Never throws: a Shopify refusal is the card's reason.
 */
export async function getCustomerSources(ctx: InsightsContext, model: AttributionModel): Promise<CustomerSources | { error: string }> {
  const keep = (row: Row) => ctx.marketplaces.platformOfAnalyticsChannel(row.sales_channel as string) === SHOPIFY_PLATFORM;
  const repeatWindow = qualityWindow(ctx.range, REPEAT_DAYS) as Window;
  const ltvWindow = qualityWindow(ctx.range, LTV_DAYS) as Window;
  try {
    const sourceRows = await shopifyql(ctx.shopDomain, sourcesQuery(ctx.range, model), PRIORITY.headline);
    const rows = foldSources(sourceRows, keep).map((r: Record<string, unknown>) => ({
      source: r.source as CustomerSource,
      newCount: Number(r.newCount),
      newRevenue: Number(r.newRevenue),
      returningCount: Number(r.returningCount),
      returningRevenue: Number(r.returningRevenue),
    }));

    let quality: SourceQuality[] | null = null;
    let qualityReason: string | null = null;
    let truncated = false;
    try {
      const [repeatOrders, ltvOrders] = await Promise.all([
        shopifyql(ctx.shopDomain, firstOrdersQuery(repeatWindow, model), PRIORITY.detail),
        shopifyql(ctx.shopDomain, firstOrdersQuery(ltvWindow, model), PRIORITY.detail),
      ]);
      truncated = repeatOrders.length >= FIRST_ORDERS_LIMIT || ltvOrders.length >= FIRST_ORDERS_LIMIT;
      const repeatIds = firstOrderSources(repeatOrders, keep);
      const ltvIds = firstOrderSources(ltvOrders, keep);
      // Straight to PostgREST, not through the shared cache: the arguments are
      // thousands of order ids, and the ShopifyQL behind them is cached already.
      const supabase = getSupabaseClient();
      const quality_ = async (ids: { ids: string[]; groups: string[] }) =>
        ids.ids.length
          ? ((await supabaseRpc(supabase, RPC.INSIGHTS_CUSTOMER_ACQUISITION_QUALITY, {
              p_shop: ctx.shopId,
              p_order_ids: ids.ids,
              p_groups: ids.groups,
              p_repeat_days: REPEAT_DAYS,
              p_ltv_days: LTV_DAYS,
              ...people(ctx),
            })) as Rpc[])
          : [];
      const [repeatRows, ltvRows] = await Promise.all([quality_(repeatIds), quality_(ltvIds)]);
      const repeatBy = new Map(repeatRows.map((r) => [String(r.grp), r]));
      const ltvBy = new Map(ltvRows.map((r) => [String(r.grp), r]));
      quality = (SOURCES as CustomerSource[])
        .map((source) => {
          const r = repeatBy.get(source);
          const l = ltvBy.get(source);
          const ltvCustomers = count(l?.ltv_customers);
          return {
            source,
            customers: count(r?.repeat_eligible),
            repeatRate: rateOf(count(r?.repeaters), count(r?.repeat_eligible)),
            ltvCustomers,
            ltv: ltvCustomers > 0 ? count(l?.ltv_revenue) / ltvCustomers : null,
          };
        })
        .filter((q) => q.customers > 0 || q.ltvCustomers > 0);
    } catch (error) {
      console.warn("customer acquisition quality unreadable", (error as Error).message);
      qualityReason = "insights.cx.sources.qualityFailed";
    }

    return { model, rows, quality, qualityReason, repeatWindow, ltvWindow, truncated };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

export function attributionFrom(value: string | string[] | undefined): AttributionModel {
  return parseAttributionModel(Array.isArray(value) ? value[0] : value) as AttributionModel;
}

// --- mapping -----------------------------------------------------------------

function arrayOf(value: unknown): number[] {
  if (Array.isArray(value)) return value.map((v) => count(v));
  // pg can hand an array back as its text form: {1,2,3}.
  if (typeof value === "string") return value.replace(/[{}]/g, "").split(",").filter(Boolean).map((v) => count(v));
  return [];
}

function mapSplit(row: Rpc | undefined): CustomerSplit {
  return {
    customers: count(row?.customers),
    newCustomers: count(row?.new_customers),
    returningCustomers: count(row?.returning_customers),
    newOrders: count(row?.new_orders),
    returningOrders: count(row?.returning_orders),
    newRevenue: count(row?.new_revenue),
    returningRevenue: count(row?.returning_revenue),
  };
}

function repeatFigure(row: Rpc | null, window: Window | null): CohortFigure {
  const customers = count(row?.customers);
  const eligible = arrayOf(row?.eligible)[0] ?? 0;
  const repeaters = arrayOf(row?.repeaters)[0] ?? 0;
  return { value: window ? rateOf(repeaters, eligible) : null, customers, window };
}

function ltvFigure(row: Rpc | null, window: Window | null): CohortFigure {
  const customers = count(row?.ltv_customers);
  const revenue = num(row?.ltv_revenue);
  return { value: window && customers > 0 && revenue !== null ? revenue / customers : null, customers, window };
}

function mapSegments(rows: Rpc[], vipRule: boolean): CustomerSegments {
  const byId = new Map(rows.map((r) => [String(r.segment), r]));
  const segments = (SEGMENTS as CustomerSegmentId[]).map((id) => {
    const r = byId.get(id);
    return {
      id,
      customers: count(r?.customers),
      lifetimeRevenue: count(r?.lifetime_revenue),
      rangeRevenue: count(r?.range_revenue),
      rangeCustomers: count(r?.range_customers),
      orders: count(r?.orders),
    };
  });
  return {
    segments,
    customers: segments.reduce((t, s) => t + s.customers, 0),
    rangeRevenue: segments.reduce((t, s) => t + s.rangeRevenue, 0),
    vipRule,
    activeDays: SEGMENT_DAYS.active,
    lapsedDays: SEGMENT_DAYS.lapsed,
  };
}
