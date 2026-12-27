/**
 * Storefront Agent → Conversations: the storefront advisor's chats, listed and
 * read back. Server-only. Reads `storefront_agent_conversations` and
 * `storefront_agent_conversation` (migration 01_storefront_chat_history);
 * the folding is conversation-view.mjs.
 *
 * WHICH SHOP: the advisor's own (STOREFRONT_CHAT_ALLOWED_SHOPS), as on the
 * dashboard. A conversation of any other shop reads as not found.
 *
 * NOT CACHED: a chat may be under way while it is read, and one read is one
 * request. The words are kept for STOREFRONT_CHAT_RETENTION_DAYS (365 by
 * default, storefront-chat-service.ts); the list says from when.
 */

import { foldTranscript, listRow } from "../../../../scripts/lib/storefront-chat/conversation-view.mjs";
import { STOREFRONT_AGENT_RPC } from "../../../../scripts/lib/tables.mjs";
import { supabaseRpc } from "../../../../scripts/lib/supabase-rest-client.mjs";
import type { ConversationDetail, ConversationList, ConversationRow } from "../../storefront-conversation-types";
import { getSupabaseClient } from "../insights/shared";

/** The periods the page offers, in days; anything else is the default. */
export const CONVERSATION_PERIODS = [7, 30, 90, 365] as const;
const DEFAULT_DAYS = 30;
/** Rows one list read returns; the RPC caps it at 1000 too. */
const LIST_LIMIT = 500;
const DAY_MS = 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function conversationDays(value: string | string[] | undefined): number {
  const raw = Number(Array.isArray(value) ? value[0] : value);
  return (CONVERSATION_PERIODS as readonly number[]).includes(raw) ? raw : DEFAULT_DAYS;
}

export function conversationSearch(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return String(raw ?? "").trim().slice(0, 200);
}

interface RawList {
  total: number;
  truncated: boolean;
  kept_from: string | null;
  conversations: Record<string, unknown>[];
}

export async function listStorefrontConversations(shops: string[], days: number, search: string): Promise<ConversationList> {
  const to = new Date();
  const from = new Date(to.getTime() - days * DAY_MS);
  const raw = (await supabaseRpc(getSupabaseClient(), STOREFRONT_AGENT_RPC.CONVERSATIONS, {
    p_shops: shops,
    p_from: from.toISOString(),
    p_to: to.toISOString(),
    p_search: search || null,
    p_limit: LIST_LIMIT,
  })) as RawList;
  return {
    days,
    search,
    total: Number(raw?.total ?? 0),
    truncated: Boolean(raw?.truncated),
    keptFrom: raw?.kept_from ?? null,
    rows: (raw?.conversations ?? []).map((row) => listRow(row) as ConversationRow),
  };
}

/** One conversation, or null when it is not one of the advisor's shops'. */
export async function getStorefrontConversation(shops: string[], id: string): Promise<ConversationDetail | null> {
  if (!UUID.test(id)) return null;
  const raw = await supabaseRpc(getSupabaseClient(), STOREFRONT_AGENT_RPC.CONVERSATION, { p_shops: shops, p_id: id });
  if (!raw || typeof raw !== "object") return null;
  return foldTranscript(raw) as ConversationDetail;
}
