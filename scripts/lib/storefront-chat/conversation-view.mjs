/**
 * Storefront Agent → Conversations: the storefront advisor's chats read back
 * (`storefront_agent_conversations` / `storefront_agent_conversation`,
 * migration 01_storefront_chat_history). Pure: no I/O.
 *
 * A TURN IS JOINED TO ITS QUESTION, not to its reply. `storefront_agent_turns`
 * has one row per customer message (`user_message_id`); a failed turn wrote no
 * reply at all (80 of the 378 turns in the log on 2026-12-27 were
 * `model_error`), so the transcript says « no reply » where the reply is
 * missing instead of running two questions together. The 👍 / 👎 is the
 * turn's, shown on the reply that answered it.
 *
 * NO CUSTOMER. A list row says « signed in » or not; nothing here resolves who.
 */

import { estimateCost } from '../llm-rates.mjs';

const num = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** A product named in a reply: `{ p: '/products/<handle>' }`, a bare path, or a handle. */
export function productHandle(entry) {
  const path = typeof entry === 'string' ? entry : entry && typeof entry === 'object' ? entry.p ?? entry.path ?? entry.handle : null;
  if (typeof path !== 'string' || !path.trim()) return null;
  const match = path.match(/\/products\/([^/?#]+)/);
  if (match) return decodeURIComponent(match[1]);
  return path.includes('/') ? null : path.trim();
}

function products(list, titles) {
  const seen = new Set();
  const out = [];
  for (const entry of Array.isArray(list) ? list : []) {
    const handle = productHandle(entry);
    if (!handle || seen.has(handle)) continue;
    seen.add(handle);
    out.push({ handle, title: titles?.[handle] ?? null });
  }
  return out;
}

/** The list RPC's row as the page uses it. */
export function listRow(raw) {
  const orders = (Array.isArray(raw.orders) ? raw.orders : []).map((o) => ({
    id: String(o.id),
    name: String(o.name ?? ''),
    total: o.total === null || o.total === undefined ? null : num(o.total),
    currency: o.currency ?? null,
    cancelled: Boolean(o.cancelled),
  }));
  return {
    id: String(raw.id),
    createdAt: raw.created_at,
    lastActivityAt: raw.last_activity_at,
    locale: raw.locale ?? null,
    language: languageOf(raw.locale),
    questions: num(raw.questions),
    replies: num(raw.replies),
    signedIn: Boolean(raw.signed_in),
    firstQuestion: raw.first_question ?? null,
    firstAction: raw.first_action ?? null,
    pageType: raw.page_type ?? null,
    path: raw.path ?? null,
    country: raw.country ?? null,
    intents: Array.isArray(raw.intents) ? raw.intents.filter(Boolean) : [],
    failed: num(raw.failed),
    escalated: Boolean(raw.escalated),
    unanswered: Boolean(raw.unanswered),
    ratedUp: num(raw.rated_up),
    ratedDown: num(raw.rated_down),
    routine: Boolean(raw.routine),
    carted: num(raw.carted),
    orders,
  };
}

/** `fr-FR` → `fr`; null stays null. */
export function languageOf(locale) {
  if (typeof locale !== 'string' || !locale.trim()) return null;
  return locale.trim().toLowerCase().split(/[-_]/)[0];
}

/** The flags the list filters on; each one a yes/no on a row. */
export const CONVERSATION_FLAGS = ['failed', 'escalated', 'order', 'carted', 'routine', 'rated', 'signedIn'];

export function hasFlag(row, flag) {
  switch (flag) {
    case 'failed':
      return row.failed > 0;
    case 'escalated':
      return row.escalated;
    case 'order':
      return row.orders.length > 0;
    case 'carted':
      return row.carted > 0;
    case 'routine':
      return row.routine;
    case 'rated':
      return row.ratedUp + row.ratedDown > 0;
    case 'signedIn':
      return row.signedIn;
    default:
      return false;
  }
}

/**
 * The list as filtered in the browser: an intent (any turn's), a language, and
 * flags that must all hold. Empty filters keep every row.
 *
 * @param {any[]} rows
 * @param {{ intent?: string | null, language?: string | null, flags?: string[] }} [filters]
 */
export function filterConversations(rows, { intent = null, language = null, flags = [] } = {}) {
  return rows.filter(
    (row) =>
      (!intent || row.intents.includes(intent)) &&
      (!language || row.language === language) &&
      flags.every((flag) => hasFlag(row, flag))
  );
}

/** Counts per intent, language and flag over the rows, for the filter menus. */
export function facetCounts(rows) {
  const intents = {};
  const languages = {};
  const flags = Object.fromEntries(CONVERSATION_FLAGS.map((f) => [f, 0]));
  for (const row of rows) {
    for (const intent of row.intents) intents[intent] = (intents[intent] ?? 0) + 1;
    if (row.language) languages[row.language] = (languages[row.language] ?? 0) + 1;
    for (const flag of CONVERSATION_FLAGS) if (hasFlag(row, flag)) flags[flag] += 1;
  }
  return { intents, languages, flags };
}

function turnView(t) {
  return {
    status: t.status === 'failed' ? 'failed' : 'answered',
    errorCode: t.error_code ?? null,
    route: t.route ?? null,
    rule: t.rule ?? null,
    intent: t.intent ?? null,
    model: t.model ?? null,
    modelCalls: num(t.model_calls),
    modelMs: t.model_ms === null || t.model_ms === undefined ? null : num(t.model_ms),
    inputTokens: num(t.input_tokens),
    outputTokens: num(t.output_tokens),
    toolCalls: num(t.tool_calls),
    toolFailures: num(t.tool_failures),
    fallbacks: Array.isArray(t.fallbacks) ? t.fallbacks : [],
    unanswered: Boolean(t.unanswered),
    escalated: Boolean(t.escalated),
    latencyMs: t.latency_ms === null || t.latency_ms === undefined ? null : num(t.latency_ms),
    backfilled: Boolean(t.backfilled),
    feedback: t.feedback === 'up' || t.feedback === 'down' ? t.feedback : null,
    createdAt: t.created_at ?? null,
  };
}

/**
 * The detail RPC's document as a timeline: each question with its turn, then
 * the reply (with the products it showed and the turn's 👍 / 👎), or a
 * « no reply » entry where none came. Also the turns' cost, priced at read time.
 */
export function foldTranscript(doc, { rates } = {}) {
  const titles = doc.products && typeof doc.products === 'object' ? doc.products : {};
  const turns = new Map((doc.turns ?? []).map((t) => [String(t.user_message_id), turnView(t)]));
  const entries = [];
  let open = null; // the question still waiting for its reply

  const closeUnanswered = () => {
    if (open) entries.push({ kind: 'noReply', id: `${open.id}:none`, errorCode: open.turn?.errorCode ?? null });
    open = null;
  };

  for (const m of doc.messages ?? []) {
    if (m.role === 'user') {
      closeUnanswered();
      const question = {
        kind: 'question',
        id: String(m.id),
        at: m.created_at,
        text: m.content,
        action: m.action ?? null,
        page: {
          type: m.page_type ?? null,
          path: m.path ?? null,
          product: m.product_handle ? { handle: m.product_handle, title: titles[m.product_handle] ?? null } : null,
        },
        country: m.country ?? null,
        signedIn: Boolean(m.logged_in),
        turn: turns.get(String(m.id)) ?? null,
      };
      entries.push(question);
      open = question;
    } else {
      const followUp = m.follow_up && typeof m.follow_up === 'object' ? m.follow_up : null;
      entries.push({
        kind: 'reply',
        id: String(m.id),
        at: m.created_at,
        text: m.content,
        model: m.model ?? null,
        products: products(m.products, titles),
        followUp: followUp && (followUp.text || (followUp.products ?? []).length)
          ? { text: followUp.text ?? null, products: products(followUp.products, titles) }
          : null,
        cartAdd: m.cart_add === null || m.cart_add === undefined ? null : num(m.cart_add),
        orderLookups: m.order_lookups === null || m.order_lookups === undefined ? null : num(m.order_lookups),
        feedback: open?.turn?.feedback ?? null,
        answers: open ? open.id : null,
      });
      open = null;
    }
  }
  // The last question with no reply: failed, or still being answered.
  if (open && open.turn?.status === 'failed') closeUnanswered();

  const allTurns = [...turns.values()];
  let costUsd = null;
  let unpriced = false;
  for (const t of allTurns) {
    if (!t.model || t.inputTokens + t.outputTokens === 0) continue;
    const cost = estimateCost({ model: t.model, inputTokens: t.inputTokens, outputTokens: t.outputTokens, ...(rates ? { rates } : {}) });
    if (!cost.rated) {
      unpriced = true;
      continue;
    }
    costUsd = (costUsd ?? 0) + cost.totalUsd;
  }

  const firstQuestion = entries.find((e) => e.kind === 'question') ?? null;
  const events = doc.events ?? [];
  return {
    session: {
      id: String(doc.session.id),
      createdAt: doc.session.created_at,
      lastActivityAt: doc.session.last_activity_at,
      locale: doc.session.locale ?? null,
      turnCount: num(doc.session.turn_count),
    },
    entries,
    turns: (doc.messages ?? [])
      .filter((m) => m.role === 'user')
      .map((m) => ({ questionId: String(m.id), at: m.created_at, text: m.content, action: m.action ?? null, turn: turns.get(String(m.id)) ?? null })),
    startPage: firstQuestion?.page ?? null,
    country: firstQuestion?.country ?? null,
    signedIn: entries.some((e) => e.kind === 'question' && e.signedIn),
    orders: (doc.orders ?? []).map((o) => ({
      id: String(o.id),
      name: String(o.name ?? ''),
      total: o.total === null || o.total === undefined ? null : num(o.total),
      currency: o.currency ?? null,
      createdAt: o.created_at ?? null,
      cancelled: Boolean(o.cancelled),
    })),
    outcome: {
      routine: events.some((e) => e.event_type === 'routine_builder_completed'),
      carted: events.filter((e) => e.event_type === 'added_to_cart').length,
      clicked: events.filter((e) => e.event_type === 'product_clicked').length,
      escalated: allTurns.some((t) => t.escalated),
      failed: allTurns.filter((t) => t.status === 'failed').length,
    },
    totals: {
      inputTokens: allTurns.reduce((s, t) => s + t.inputTokens, 0),
      outputTokens: allTurns.reduce((s, t) => s + t.outputTokens, 0),
      costUsd,
      unpriced,
    },
  };
}

/**
 * A reply's text as runs: the advisor writes `**bold**` (the widget renders
 * it), nothing else. Unpaired markers stay as text.
 */
export function boldRuns(text) {
  const out = [];
  const source = String(text ?? '');
  const re = /\*\*(.+?)\*\*/gs;
  let last = 0;
  for (const m of source.matchAll(re)) {
    if (m.index > last) out.push({ text: source.slice(last, m.index), bold: false });
    out.push({ text: m[1], bold: true });
    last = m.index + m[0].length;
  }
  if (last < source.length) out.push({ text: source.slice(last), bold: false });
  return out;
}
