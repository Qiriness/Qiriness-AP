/**
 * Marketing Performance's KPI row, trend chart and LTV:CAC cohorts.
 *
 * SOURCES: our own orders (kept live by the order and refund webhooks,
 * `insights_marketing_sales` and `insights_customer_cohorts`) and the ad sync
 * (`ad_days`, nightly). NO ShopifyQL, so this renders in well under a second
 * and before the attribution tables (./marketing-performance-service.ts).
 *
 * Net sales follow Shopify's definition and were measured against ShopifyQL
 * within ~1% per month (01_marketing_kpis.sql); new customers are the
 * Customers panel's population, so both panels count the same people.
 *
 * Server-only.
 */

import { LTV_DAYS } from "../../../../scripts/lib/customer-insights.mjs";
import { bucketKeys, bucketLabel, bucketTitle, fromKey, normaliseKey, step, toKey, truncate, wallClock } from "../../../../scripts/lib/insights-range.mjs";
import { benchmarkLtv, cohortLtvCac, executiveFigures, ratioFloor, ratioSeries } from "../../../../scripts/lib/marketing-metrics.mjs";
import { SHOPIFY_PLATFORM } from "../../../../scripts/lib/marketplaces.mjs";
import { RPC, SOCIAL_RPC, SOCIAL_T } from "../../../../scripts/lib/tables.mjs";
import type { ExecutiveFigures, LtvCacCohort, MarketingKpiData, MarketingSeriesId } from "../../marketing-types";
import type { LivePart, SeriesPoint } from "../../types";
import { BLOCKED_MARKETPLACE } from "./analytics";
import { rangeArgs, type InsightsContext } from "./context";
import { adSpendOf, shopCurrency, type PaidRead } from "./marketing-performance-service";
import { ordersCoverage } from "./orders";
import { previousCovered, toSeries } from "./series";
import { callRpc, count } from "./shared";
import { coverageOf } from "./social-service";

type Rpc = Record<string, unknown>;

/** Cohorts read back this far, so the benchmark has twelve that have had their year. */
const COHORT_MONTHS = 24;

/** The own store only: marketplaces have no ads of ours and mint one customer per order. */
function own(ctx: InsightsContext) {
  const { channels, notChannels } = ctx.marketplaces.channelFilter(SHOPIFY_PLATFORM);
  return { p_channels: channels, p_not_channels: notChannels };
}

interface Sales {
  orders: number;
  netSales: number;
  newCustomers: number;
  newCustomerNet: number;
}

const salesOf = (row: Rpc | undefined): Sales => ({
  orders: count(row?.orders),
  netSales: count(row?.net_sales),
  newCustomers: count(row?.new_customers),
  newCustomerNet: count(row?.new_customer_net),
});

export async function readMarketingKpis(ctx: InsightsContext, paidRead: Promise<PaidRead>): Promise<LivePart<MarketingKpiData | null>> {
  if (ctx.marketplaces.isMarketplace(ctx.platform)) return { blockedReason: BLOCKED_MARKETPLACE, value: null };
  try {
    const range = ctx.range;
    const compare = range.preset !== "all" && previousCovered(range, ordersCoverage(ctx));
    const sales = (window: { from: string; to: string }, grain: string | null) =>
      callRpc<Rpc>(RPC.INSIGHTS_MARKETING_SALES, { ...rangeArgs(ctx, window), ...own(ctx), p_grain: grain });

    // The cohort window: COHORT_MONTHS back from this month, never before the order history.
    const thisMonth = truncate(fromKey(range.now), "month");
    const historyStart = ctx.freshness.ordersFrom ? truncate(wallClock(ctx.freshness.ordersFrom, ctx.tz), "month") : null;
    let cohortFrom = step(thisMonth, "month", -COHORT_MONTHS);
    if (historyStart && historyStart > cohortFrom) cohortFrom = historyStart;
    const cohortTo = step(thisMonth, "month", 1);
    const cohortWindow = { from: toKey(cohortFrom), to: toKey(cohortTo) };

    const [currency, paid, now, before, bucketRows, cohortRows, spendRows, adCoverage] = await Promise.all([
      shopCurrency(ctx.shopId),
      paidRead,
      sales(range, null),
      compare ? sales(range.previous, null) : Promise.resolve(null),
      range.grain === "hour" ? Promise.resolve([] as Rpc[]) : sales(range, range.grain),
      callRpc<Rpc>(RPC.INSIGHTS_CUSTOMER_COHORTS, { ...rangeArgs(ctx, cohortWindow), ...own(ctx), p_grain: "month", p_windows: [LTV_DAYS], p_ltv_days: LTV_DAYS }),
      callRpc<Rpc>(SOCIAL_RPC.PAID_SERIES, { p_shop: ctx.shopId, p_from: cohortWindow.from, p_to: cohortWindow.to, p_grain: "month" }),
      coverageOf(SOCIAL_T.AD_DAYS, ctx.shopId),
    ]);

    // --- cohorts and the benchmark LTV
    const cohortKeys = bucketKeys(cohortFrom, cohortTo, "month") as string[];
    const cohortBy = new Map(cohortRows.map((r) => [normaliseKey(r.bucket), r]));
    const kinds = new Set<string>(paid?.panel.kinds ?? []);
    const spendRowsPaid = spendRows.filter((r) => kinds.has(String(r.kind)));
    const currencies = new Set(spendRowsPaid.map((r) => String(r.currency)));
    const spendBy = new Map<string, number>();
    for (const r of spendRowsPaid) spendBy.set(normaliseKey(r.bucket), (spendBy.get(normaliseKey(r.bucket)) ?? 0) + count(r.spend));
    const monthly = cohortKeys.map((key) => {
      const row = cohortBy.get(key);
      return { key, customers: count(row?.customers), ltvCustomers: count(row?.ltv_customers), ltvRevenue: count(row?.ltv_revenue) };
    });
    const benchmark = benchmarkLtv(monthly) as MarketingKpiData["benchmark"];

    // A cohort month has a CAC only when the ad sync covered ALL of it: a month
    // the sync entered half-way would show half its spend and a flattering ratio.
    const adStart = adCoverage.from ? wallClock(adCoverage.from, "UTC") : null;
    const firstFullMonth = adStart ? toKey(adStart.getTime() === truncate(adStart, "month").getTime() ? adStart : step(truncate(adStart, "month"), "month", 1)) : null;
    let cohortsBlockedReason: string | null = null;
    if (!kinds.size) cohortsBlockedReason = "insights.mkt.state.noAdsConnected";
    else if (currencies.size > 1 || (currency && currencies.size === 1 && !currencies.has(currency))) cohortsBlockedReason = "insights.mkt.state.mixedCurrency";
    const cohorts: LtvCacCohort[] = cohortsBlockedReason
      ? []
      : (cohortLtvCac(
          monthly
            .filter((c) => firstFullMonth !== null && c.key >= firstFullMonth)
            .map((c) => ({ ...c, spend: spendBy.get(c.key) ?? 0 })),
          benchmark?.ltv ?? null
        ) as LtvCacCohort[]);
    const cohortPoints: SeriesPoint[] = cohorts.map((c) => ({
      key: c.key,
      label: bucketLabel(c.key, "month"),
      title: bucketTitle(c.key, "month"),
      grain: "month",
      value: c.ratio,
      // Hollow marker: projected with the benchmark, not yet the cohort's own year.
      state: c.mature ? "measured" : "partial",
    }));

    // --- KPI row
    const figures = (s: Sales, which: "current" | "previous"): ExecutiveFigures => {
      const spend = adSpendOf(paid, which, currency);
      return executiveFigures({
        websiteNet: s.netSales,
        adSpend: spend.spend,
        adSpendReason: spend.reason,
        // No source of non-ad marketing costs is configured yet (see the profitability plan).
        otherMarketingCosts: null,
        providerRevenue: spend.providerRevenue,
        // Attribution-based: read from ShopifyQL by the performance service.
        shopifyPaidNet: null,
        shopifyPaidOrders: null,
        newCustomers: s.newCustomers,
        newCustomerNet: s.newCustomerNet,
        returningNet: s.netSales - s.newCustomerNet,
        ltv12: benchmark?.ltv ?? null,
      }) as ExecutiveFigures;
    };

    // --- trend
    let series: MarketingKpiData["series"] = null;
    let seriesBlockedReason: string | null = null;
    let floor = 0;
    const spendSeries = paid?.panel.series?.spend ?? null;
    if (range.grain === "hour") seriesBlockedReason = "insights.mkt.trend.hourly";
    else if (!paid) seriesBlockedReason = "insights.mkt.state.noAdsConnected";
    else if (!spendSeries) seriesBlockedReason = paid.panel.seriesBlockedReason ?? "insights.mkt.state.noSpend";
    else {
      const line = (pick: (s: Sales) => number) =>
        toSeries(range, bucketRows as (Rpc & { bucket: unknown })[], (row) => pick(salesOf(row ?? undefined)), ordersCoverage(ctx));
      const net = line((s) => s.netSales);
      const newNet = line((s) => s.newCustomerNet);
      const customers = line((s) => s.newCustomers);
      const like = (base: SeriesPoint[], values: { value: number | null; state: string }[]): SeriesPoint[] =>
        base.map((p, i) => ({ ...p, value: values[i].value, state: values[i].state as SeriesPoint["state"] }));
      floor = ratioFloor(spendSeries);
      const all: Record<MarketingSeriesId, SeriesPoint[]> = {
        netSales: net,
        spend: spendSeries,
        mer: like(net, ratioSeries(spendSeries, net, "per-spend", floor)),
        newCustomerMer: like(net, ratioSeries(spendSeries, newNet, "per-spend", floor)),
        ncac: like(net, ratioSeries(spendSeries, customers, "spend-per", floor)),
        newCustomers: customers,
      };
      series = all;
    }

    return {
      blockedReason: null,
      value: {
        currency,
        kpis: {
          current: figures(salesOf(now[0]), "current"),
          previous: before ? figures(salesOf(before[0]), "previous") : null,
        },
        series,
        seriesBlockedReason,
        ratioFloor: floor,
        benchmark,
        cohorts,
        cohortPoints,
        cohortsBlockedReason,
      },
    };
  } catch (error) {
    return { blockedReason: error instanceof Error ? error.message : String(error), value: null };
  }
}
