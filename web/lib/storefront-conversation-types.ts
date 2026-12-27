/**
 * Storefront Agent → Conversations: the contract between
 * conversations-service.ts and the page. Shapes are built by
 * scripts/lib/storefront-chat/conversation-view.mjs.
 */
import type { AgentIntent, AgentRoute } from "./storefront-agent-types";

export type ConversationFlag = "failed" | "escalated" | "order" | "carted" | "routine" | "rated" | "signedIn";

export interface ConversationOrder {
  id: string;
  name: string;
  total: number | null;
  currency: string | null;
  cancelled: boolean;
  createdAt?: string | null;
}

export interface ConversationRow {
  id: string;
  createdAt: string;
  lastActivityAt: string;
  locale: string | null;
  language: string | null;
  questions: number;
  replies: number;
  signedIn: boolean;
  firstQuestion: string | null;
  firstAction: string | null;
  pageType: string | null;
  path: string | null;
  country: string | null;
  intents: AgentIntent[];
  failed: number;
  escalated: boolean;
  unanswered: boolean;
  ratedUp: number;
  ratedDown: number;
  routine: boolean;
  carted: number;
  orders: ConversationOrder[];
}

export interface ConversationList {
  /** The period's days (one of CONVERSATION_PERIODS). */
  days: number;
  search: string;
  /** Matching conversations in the period; `rows` holds at most the limit of them. */
  total: number;
  truncated: boolean;
  /** The oldest conversation still kept: older ones were purged. */
  keptFrom: string | null;
  rows: ConversationRow[];
}

export interface ConversationProduct {
  handle: string;
  title: string | null;
}

export interface ConversationTurn {
  status: "answered" | "failed";
  errorCode: string | null;
  route: AgentRoute | null;
  rule: string | null;
  intent: AgentIntent | null;
  model: string | null;
  modelCalls: number;
  modelMs: number | null;
  inputTokens: number;
  outputTokens: number;
  toolCalls: number;
  toolFailures: number;
  fallbacks: string[];
  unanswered: boolean;
  escalated: boolean;
  latencyMs: number | null;
  backfilled: boolean;
  feedback: "up" | "down" | null;
  createdAt: string | null;
}

export interface ConversationPage {
  type: string | null;
  path: string | null;
  product: ConversationProduct | null;
}

export type TranscriptEntry =
  | {
      kind: "question";
      id: string;
      at: string;
      text: string;
      action: string | null;
      page: ConversationPage;
      country: string | null;
      signedIn: boolean;
      turn: ConversationTurn | null;
    }
  | {
      kind: "reply";
      id: string;
      at: string;
      text: string;
      model: string | null;
      products: ConversationProduct[];
      followUp: { text: string | null; products: ConversationProduct[] } | null;
      cartAdd: number | null;
      orderLookups: number | null;
      feedback: "up" | "down" | null;
      answers: string | null;
    }
  | { kind: "noReply"; id: string; errorCode: string | null };

export interface ConversationDetail {
  session: { id: string; createdAt: string; lastActivityAt: string; locale: string | null; turnCount: number };
  entries: TranscriptEntry[];
  turns: { questionId: string; at: string; text: string; action: string | null; turn: ConversationTurn | null }[];
  startPage: ConversationPage | null;
  country: string | null;
  signedIn: boolean;
  orders: ConversationOrder[];
  outcome: { routine: boolean; carted: number; clicked: number; escalated: boolean; failed: number };
  totals: { inputTokens: number; outputTokens: number; costUsd: number | null; unpriced: boolean };
}
