/**
 * Everything a panel needs to know before it reads a figure: which shop, whose
 * clock, which range, which platform, and how current each source is.
 *
 * Resolved once per request from the URL, so a panel is a pure function of its
 * address — linkable, bookmarkable, and identical for two people reading it.
 *
 * Server-only.
 */

import { RPC, T } from "../../../../scripts/lib/tables.mjs";
import { loadConfig } from "../../../../scripts/lib/sync-config.mjs";
import {
  isValidTimeZone,
  monthOptions,
  resolveRange,
} from "../../../../scripts/lib/insights-range.mjs";
import { getMarketplaces, type Marketplaces } from "../marketplaces";
import { describeFreshness } from "../../../../scripts/lib/insights-freshness.mjs";
import type { Freshness, FreshnessItem, InsightsRange, PlatformId } from "../../types";
import { unstable_cache } from "next/cache";
import { supabaseRpc, supabaseSelect } from "../../../../scripts/lib/supabase-rest-client.mjs";
import { CACHE_TAGS } from "../cache-tags";
import { dashboardShops, shopForSlug } from "../../../../scripts/lib/dashboard-shops.mjs";
import { getShopByDomain } from "../shop";
import { getSupabaseClient, INSIGHTS_TTL_SECONDS } from "./shared";

async function freshnessRowLive(shopId: string): Promise<Record<string, any> | null> {
  const [rows, agents] = await Promise.all([
    supabaseRpc(getSupabaseClient(), RPC.INSIGHTS_FRESHNESS, { p_shop: shopId }),
    agentCalls(shopId),
  ]);
  const row = Array.isArray(rows) ? (rows[0] ?? null) : null;
  return row ? { ...row, ...agents } : null;
}

/**
 * The agents' latest model calls, for the « Agents » light (`describeAgents`).
 * Its own read rather than a column of `insights_freshness`: the function's
 * `last_llm_call_at` counts failed calls too, which is exactly what an outage
 * produces. Two small reads on `(shop_id, occurred_at)`; the second only when
 * none of the latest calls succeeded. Best-effort: no light rather than no strip.
 */
async function agentCalls(shopId: string): Promise<{ agent_calls: unknown[]; agent_last_success_at: string | null }> {
  try {
    const client = getSupabaseClient();
    const calls = (await supabaseSelect(client, T.LLM_USAGE, { shop_id: shopId }, "occurred_at,succeeded", {
      order: "occurred_at.desc",
      limit: 20,
    })) as Array<{ occurred_at: string; succeeded: boolean }>;
    let lastSuccess = calls.find((c) => c.succeeded !== false)?.occurred_at ?? null;
    if (!lastSuccess && calls.length > 0) {
      const [hit] = (await supabaseSelect(client, T.LLM_USAGE, { shop_id: shopId, succeeded: true }, "occurred_at", {
        order: "occurred_at.desc",
        limit: 1,
      })) as Array<{ occurred_at: string }>;
      lastSuccess = hit?.occurred_at ?? null;
    }
    return { agent_calls: calls, agent_last_success_at: lastSuccess };
  } catch (error) {
    console.warn("agent calls unreadable", (error as Error).message);
    return { agent_calls: [], agent_last_success_at: null };
  }
}

/**
 * The freshness row as Insights serves it: from the shared cache, WITH THE TIME
 * IT WAS READ. That time is what the header's « Live · HH:MM » shows, so it
 * names how old the figures on screen are rather than when the page rendered.
 */
const cachedFreshness = unstable_cache(
  async (shopId: string) => ({ row: await freshnessRowLive(shopId), readAt: new Date().toISOString() }),
  ["insights-freshness"],
  { revalidate: INSIGHTS_TTL_SECONDS, tags: [CACHE_TAGS.insights] }
);

/**
 * The freshness row to describe: the cached one while it is within the TTL,
 * otherwise read live. A STALE ENTRY IS SERVED FIRST AND RECOMPUTED BEHIND IT,
 * so the first visit after two quiet days read the row from two days ago and
 * said « Orders synced 2 days ago » while the nightly had run that morning
 * (2026-10-28). A stale panel figure is labelled by « Live · HH:MM »; a stale
 * freshness row contradicts itself, since its age is taken against now.
 */
async function currentFreshnessRow(shopId: string, cached: { row: Record<string, any> | null; readAt: string }, now: Date) {
  if (now.getTime() - Date.parse(cached.readAt) <= INSIGHTS_TTL_SECONDS * 1000) return cached.row;
  try {
    return await freshnessRowLive(shopId);
  } catch {
    return cached.row;
  }
}

export interface InsightsContext {
  shopId: string;
  /** The shop's store domain: what ShopifyQL is asked on (`.myshopify.com`). */
  shopDomain: string;
  /** The shop's slug, as the URL carries it (`?shop=`). */
  shopSlug: string;
  /** True for the support desk's shop: only it has Support and Agent. */
  supportDesk: boolean;
  tz: string;
  /** True when the shop has no timezone yet and days are cut in UTC. */
  tzFallback: boolean;
  range: InsightsRange;
  platform: PlatformId;
  /** The shop's marketplaces (`sales_channels`): the platform filter's choices and their handles. */
  marketplaces: Marketplaces;
  freshness: Freshness;
  /** When this render read the database — what "Updated" on the page means. */
  renderedAt: string;
  /** The calendar months a reader can pick, newest first: first order month to now. */
  months: { id: string; label: string }[];
}

export type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Just the freshness pills, for a page outside Insights (Tickets). The same
 * RPC and the same `describeFreshness` as the panels, so the two agree.
 * Never throws: a page must not fail because this line could not be read.
 */
export async function readFreshnessItems(shopId: string, now: Date = new Date()): Promise<FreshnessItem[]> {
  try {
    // Live, not cached: the Tickets banner says how long ago mail last synced.
    const row = await freshnessRowLive(shopId);
    return describeFreshness(row, now) as FreshnessItem[];
  } catch (error) {
    console.warn("freshness unreadable", (error as Error).message);
    return [];
  }
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * The shop a URL names (`?shop=`, which the middleware always sets on an
 * Insights page), or the SUPPORT DESK'S shop when it names none. Never the
 * first listed: the worker's monthly report asks with no shop and must stay the
 * desk shop's whatever order DASHBOARD_SHOPS lists. Never a shop outside
 * DASHBOARD_SHOPS: an unknown slug is the desk shop, not an error.
 */
export function insightsShopFor(searchParams: SearchParams = {}) {
  const env = process.env;
  const shop = shopForSlug(first(searchParams.shop), env) ?? dashboardShops(env).find((s: { desk: boolean }) => s.desk) ?? null;
  if (!shop) throw new Error(`No shop configured: set SHOPIFY_STORE_DOMAIN.`);
  return shop as { slug: string; domain: string; desk: boolean };
}

export async function resolveInsightsContext(searchParams: SearchParams = {}): Promise<InsightsContext> {
  const selected = insightsShopFor(searchParams);
  const shop = await getShopByDomain(selected.domain);
  if (!shop) {
    throw new Error(`No shop record found for ${selected.domain}. Run a Shopify sync first.`);
  }

  const tzFallback = !isValidTimeZone(shop.ianaTimezone);
  const tz = tzFallback ? "UTC" : (shop.ianaTimezone as string);
  const now = new Date();

  // Freshness first: "All time" starts at the first synced order, which only
  // this row knows. It needs nothing from the range, so the order costs nothing.
  const [cached, marketplaces] = await Promise.all([cachedFreshness(shop.id), getMarketplaces(shop.id)]);
  // `readAt` stays the cache's: « Live · HH:MM » dates the panel figures, which are cached the same way.
  const readAt = cached.readAt;
  const freshnessRow = await currentFreshnessRow(shop.id, cached, now);

  const range = resolveRange(
    {
      range: first(searchParams.range),
      from: first(searchParams.from),
      to: first(searchParams.to),
      month: first(searchParams.month),
    },
    { tz, now, earliest: freshnessRow?.first_order_at ?? null }
  ) as unknown as InsightsRange;

  return {
    shopId: shop.id,
    shopDomain: selected.domain,
    shopSlug: selected.slug,
    supportDesk: selected.desk,
    tz,
    tzFallback,
    range,
    platform: marketplaces.parsePlatform(first(searchParams.platform)) as PlatformId,
    marketplaces,
    freshness: {
      items: describeFreshness(freshnessRow, now) as FreshnessItem[],
      ordersFrom: freshnessRow?.first_order_at ?? null,
      ordersThrough: freshnessRow?.orders_synced_at ?? null,
      mailFrom: freshnessRow?.first_mail_at ?? null,
      mailThrough: freshnessRow?.mail_synced_through ?? null,
      topicMapBuiltAt: freshnessRow?.topic_map_built_at ?? null,
    },
    // When the cached figures were read, not when this page rendered.
    renderedAt: readAt,
    months: monthOptions({ tz, now, earliest: freshnessRow?.first_order_at ?? null }),
  };
}

/** The range arguments every ranged function takes. */
export function rangeArgs(ctx: InsightsContext, window: { from: string; to: string } = ctx.range) {
  return { p_shop: ctx.shopId, p_from: window.from, p_to: window.to, p_tz: ctx.tz };
}

/** The range arguments plus the platform's channel filter, for the order functions. */
export function orderArgs(
  ctx: InsightsContext,
  window: { from: string; to: string } = ctx.range,
  platform: PlatformId = ctx.platform
) {
  const { channels, notChannels } = ctx.marketplaces.channelFilter(platform);
  return { ...rangeArgs(ctx, window), p_channels: channels, p_not_channels: notChannels };
}
