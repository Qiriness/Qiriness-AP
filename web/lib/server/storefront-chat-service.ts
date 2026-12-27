/**
 * The storefront advisor's conversation: one customer message in, one reply
 * out, both kept.
 *
 * Server-only. The route has already proved the shop (app proxy signature +
 * allow-list) and validated the body; this file owns the session, the caps and
 * the log. What answers is `storefront_sales_agent` (scripts/lib/storefront-chat
 * /agent.mjs) — the mock today — and it is handed the message, the page context
 * and this session's own history. Nothing else: no customer, no order, no SQL.
 *
 * ONE CONVERSATION, ONE PERSON. With purchase history on, a signed-in
 * customer's replies carry `context.identity` (an HMAC ref, never the id), and
 * a session is continued only by that customer (customer-identity.mjs). Anyone
 * else — another account, or the same browser after signing out — gets a new
 * session, so nothing of one customer's purchases reaches the next.
 *
 * THEIR PURCHASES are handed to the agent as a loader, not as data: it reads
 * them only on a turn that needs them (purchase-turn.mjs), at most once per
 * customer every PURCHASE_TTL_MS, and every read is logged
 * (purchase-summary-repository.mjs).
 *
 * THE TOKEN IS MINTED HERE. A token the browser sends is used only if it names
 * a session of the same shop; anything else opens a new session with a token
 * Postgres generated, which the reply hands back.
 *
 * CAPS BEFORE SPEND. Per-session turns and per-shop daily customer messages are
 * checked before the agent runs, so the model sits behind a door that already
 * has a limit. Both are numbers on the shop's row, set on Storefront Agent →
 * Dashboard (chat-caps.mjs), read at most once a minute and alongside the
 * session, so they add no wait to a message.
 *
 * WHICH AGENT ANSWERS: the model, unless `STOREFRONT_CHAT_AGENT=mock` or there
 * is no OPENAI_API_KEY (owner, 2026-11-02: switches in code, not variables).
 * What keeps a deploy from spending is the door, not this switch: the route
 * answers only STOREFRONT_CHAT_ALLOWED_SHOPS (empty allows nobody), and the
 * widget runs only in a theme whose app embed is switched on.
 */

import { createOpenAIClient } from "../../../agent/src/llm/openai-client.mjs";
import { loadCompany } from "../../../scripts/lib/company.mjs";
import { createMockAgent } from "../../../scripts/lib/storefront-chat/agent.mjs";
import { loadCatalogue } from "../../../scripts/lib/storefront-chat/product-repository.mjs";
import { loadKnowledge, createProductPolicyReader, KNOWLEDGE_TTL_MS } from "../../../scripts/lib/storefront-chat/knowledge-repository.mjs";
import { createAgentCache, readSourceStamp } from "../../../scripts/lib/storefront-chat/agent-freshness.mjs";
import { createNamedCodeReader, createShoppingReader, createPublicPromotionReader, createRoutineCodeReader } from "../../../scripts/lib/storefront-chat/shopping-repository.mjs";
import { parseAllowedShops } from "../../../scripts/lib/storefront-chat/app-proxy-signature.mjs";
import { refsFromHistory } from "../../../scripts/lib/storefront-chat/conversation-refs.mjs";
import { advisorStateFromHistory } from "../../../scripts/lib/storefront-chat/advisor-state.mjs";
import { ANONYMOUS, identityOfHistory, mayContinue } from "../../../scripts/lib/storefront-chat/customer-identity.mjs";
import { createPurchaseSummaryLookup } from "../../../scripts/lib/storefront-chat/purchase-summary.mjs";
import { createPurchaseSummaryReader } from "../../../scripts/lib/storefront-chat/purchase-summary-repository.mjs";
import { createOrderStatusReader } from "../../../scripts/lib/storefront-chat/order-status-repository.mjs";
import { recordDataAccessEvent } from "../../../scripts/lib/compliance-audit.mjs";
import { loadAdvisoryConfig } from "../../../scripts/lib/advisory/advisory-repository.mjs";
import { createAdvisor } from "../../../scripts/lib/advisory/recommend.mjs";
import { loadAdvisorKnowledge } from "../../../scripts/lib/advisory/advisor-knowledge.mjs";
import {
  DEFAULT_STOREFRONT_MODEL,
  DEFAULT_TIMEOUT_MS,
  StorefrontAgentError,
  createLlmAgent,
  noRetryWait,
  storefrontFetch,
} from "../../../scripts/lib/storefront-chat/llm-agent.mjs";
import { failureCode, turnRecord } from "../../../scripts/lib/storefront-chat/turn-metrics.mjs";
import { ADVISOR_T, STOREFRONT_AGENT_T, STOREFRONT_CHAT_RPC, STOREFRONT_CHAT_T } from "../../../scripts/lib/tables.mjs";
import { createChatCapsCache, readChatCaps } from "../../../scripts/lib/storefront-chat/chat-caps.mjs";
import { loadConfig } from "../../../scripts/lib/sync-config.mjs";
import {
  createSupabaseClient,
  supabaseInsert,
  supabaseRpc,
  supabaseSelect,
  supabaseSelectAll,
  supabaseUpdate,
  supabaseUpsert,
} from "../../../scripts/lib/supabase-rest-client.mjs";
import { getShop } from "./shop";

export interface StorefrontChatContext {
  pageType: string | null;
  productHandle: string | null;
  collectionHandle: string | null;
  locale: string | null;
  country?: string | null;
  currency?: string | null;
  market?: string | null;
  variantId?: string | null;
  loggedIn?: boolean;
  path: string | null;
}

export interface StorefrontChatRequest {
  sessionToken: string | null;
  message: string;
  action: string | null;
  /** A clarification chip's value: a product id or a care type. */
  choice: string | null;
  context: StorefrontChatContext;
  /** Ephemeral whitelist; never persisted in the session/message log. */
  cart?: object | null;
  /** The first answer under the repurchase message (handleStorefrontOpening): it is stored first. */
  opening?: boolean;
}

export interface StorefrontChoice {
  label: string;
  value: string;
}

export interface StorefrontProductCard {
  title: string;
  url: string;
  image: string | null;
  price: string | null;
  rationale: string;
  /** Shopify variant gid: the card's « Ajouter au panier », when the product has one size to buy. */
  variantId?: string;
}

/** The app's own second message after the reply (routine-flow.mjs): the routine offer, a purchase question, a card, a treat. */
export interface StorefrontFollowUp {
  text: string;
  products: StorefrontProductCard[];
  choices: StorefrontChoice[];
}

/** What the widget adds on the customer's click: one routine button, or « Oui, ajouter ». */
export interface StorefrontCartItems {
  add: { product_id: string; variant_id: string }[];
  needs_size: string[];
  /** The routine these products are (advisor_routines.ref): the widget reports it added. */
  routine_ref?: string;
  /** A finished routine's discount: the widget applies it to the cart with the products, never shows it. */
  discount_code?: string;
}

/** A routine card's product (scripts/lib/storefront-chat/routine-view.mjs): the widget draws it, the model never reads it. */
export interface StorefrontRoutineStep {
  product_id: string;
  handle: string;
  title: string;
  url: string;
  variant_id: string | null;
  in_stock: boolean;
  price: string | null;
  price_value: number | null;
  volume: string | null;
  rating: number | null;
  rating_count: number | null;
  stage: "prepare" | "activate" | "optimise" | "regenerate" | null;
  type: string | null;
  why: { tags: string[]; text: string | null };
  claims: string[];
  ingredients: string | null;
  benefits: string | null;
  usage: string | null;
  owned?: true;
}

/** The routine cards: both moments, the chosen one included, and the routine discount's saving (its code applied, never shown). */
export interface StorefrontRoutineView {
  ref?: string;
  chosen: "day" | "night" | "both";
  /** A language the chat speaks (scripts/lib/i18n/languages.mjs SUPPORTED). */
  locale: string;
  currency: string;
  moments: { part: "day" | "night"; chosen: boolean; steps: StorefrontRoutineStep[] }[];
  discount: { code: string; min_products: number; percentage?: number } | null;
}

/** The contact form link under the reply: a path on the shop's site (the `contact_form_path` parameter). */
export interface StorefrontContact {
  url: string;
}

export type StorefrontChatResult =
  | { ok: true; sessionId: string; conversationId: string; turnId: string; reply: { text: string; products: StorefrontProductCard[]; choices: StorefrontChoice[]; followUp?: StorefrontFollowUp; contact?: StorefrontContact; routineCart?: StorefrontCartItems; routineView?: StorefrontRoutineView; cart?: StorefrontCartItems; layout?: "routine" } }
  | { ok: false; status: 429; code: "session_limit" | "daily_limit" }
  | { ok: false; status: 503; code: "unavailable" };

/** From the signed app proxy query only (customer-identity.mjs). */
export type StorefrontIdentity = { kind: "anonymous" } | { kind: "customer"; shopifyCustomerId: string; ref: string };

interface SessionRow {
  id: string;
  session_token: string;
  turn_count: number;
}

/** History the agent sees. Plenty for a sales conversation; bounded for Phase 2 cost. */
const HISTORY_MESSAGES = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * How long an idle conversation's words are kept. A year (owner, 2026-12-27,
 * so Storefront Agent → Conversations can be read back); was 30 days.
 */
function retentionDays() {
  return positiveInt(process.env.STOREFRONT_CHAT_RETENTION_DAYS, 365);
}

/** The shop's two caps (chat-caps.mjs): its own numbers, else the defaults; never a reason to fail a message. */
const chatCaps = createChatCapsCache((shopDomain: string) => readChatCaps(client(), shopDomain), {
  onError: (error: unknown) => console.warn("[storefront chat] caps unreadable, last known or defaults apply", error instanceof Error ? error.message : error),
});

function client() {
  return createSupabaseClient(loadConfig(process.env as Record<string, string | undefined>));
}

type Agent = ReturnType<typeof createMockAgent> | ReturnType<typeof createLlmAgent>;

const AGENT_TTL_MS = KNOWLEDGE_TTL_MS;
const AGENT_REFRESH_AHEAD_MS = 60 * 1000;

/**
 * The agent for this request. Checked against its sources every five minutes,
 * so an edited company description, a new model or a nightly product sync
 * reaches it without a restart, and never rebuilt per message.
 *
 * THE CATALOGUE IS LOADED WHOLE, and handed to the agent: about 100 live
 * products, whitelisted by product-repository.mjs. Its tools then answer from
 * memory, so a tool round costs the model's time and no database round trip.
 * `STOREFRONT_CHAT_TOOLS=off` withholds it, which is Phase 2 again.
 *
 * RELOADED ONLY WHEN SOMETHING CHANGED (agent-freshness.mjs). The whole load is
 * ~1.15 MB; it was repeated every five minutes of chat, ~33 MB of egress a day.
 * Now the five-minute check reads a fingerprint of the sources, a few kB, and
 * renews the agent when nothing moved.
 *
 * STALE WHILE IT REFRESHES, NEVER SERVED EXPIRED. The customer who arrives as
 * the copy nears its lifetime is answered from it while the check runs; one
 * past its lifetime (a pause of five minutes or more) waits for the check, so
 * the policies are never answered from expired knowledge (« do you allow
 * payments in three times? » answered « unavailable », dev store, 2026-10-06).
 */
const agents = createAgentCache({
  build: (key: string) => buildAgent(client(), key),
  readStamp: async () => {
    const shop = await getShop();
    if (!shop) throw new Error("shop not synced");
    const db = client();
    return readSourceStamp((table: string, filters: object, columns: string, options?: object) => supabaseSelect(db, table, filters, columns, options), shop.id);
  },
  ttlMs: AGENT_TTL_MS,
  aheadMs: AGENT_REFRESH_AHEAD_MS,
  onError: (error: unknown) => console.warn("[storefront chat] catalogue refresh failed", error instanceof Error ? error.message : error),
});

async function currentAgent(): Promise<Agent> {
  if (process.env.STOREFRONT_CHAT_AGENT === "mock" || !process.env.OPENAI_API_KEY) return createMockAgent();
  const model = process.env.STOREFRONT_CHAT_MODEL || DEFAULT_STOREFRONT_MODEL;
  return agents.current(model) as Promise<Agent>;
}

/**
 * The beauty consultation engine: the brand's playbooks (advisor_* tables,
 * loaded by `npm run advisor:load`) over the advisor's catalogue. No playbook
 * loaded, or a config that does not validate: null, and the advisor advises
 * from search as before.
 *
 * With the shop's active knowledge (`advisor_knowledge`: the spreadsheet's
 * products and the routines assembled from it; owner made it live on
 * 2026-10-16), the foundation engine runs instead, and the agent gets the same
 * product knowledge. No knowledge, or a failed read: the playbooks, as before.
 */
async function buildAdvisor(
  reader: { selectAll: (table: string, filters: object, columns: string) => Promise<unknown> },
  shopId: string,
  catalogue: { products: { handle: string; collections: string[] }[]; collections: unknown[] } | null,
) {
  if (!catalogue) return null;
  try {
    const raw = await loadAdvisoryConfig(reader as never, shopId);
    if (!raw) return null;
    const loaded = await loadAdvisorKnowledge(reader as never, shopId).catch((error: unknown) => {
      console.warn("[storefront chat] knowledge unavailable, playbooks run", error instanceof Error ? error.message : error);
      return null;
    });
    return {
      advisor: createAdvisor(raw, catalogue, loaded ? { knowledge: loaded.knowledge, routines: loaded.routines } : {}),
      productKnowledge: loaded?.knowledge ?? null,
      repurchaseOpening: (loaded?.routines as { repurchase_opening?: object } | undefined)?.repurchase_opening ?? null,
    };
  } catch (error) {
    console.warn("[storefront chat] advisor unavailable", error instanceof Error ? error.message : error);
    return null;
  }
}

async function buildAgent(db: ReturnType<typeof client>, model: string): Promise<{ agent: Agent; knowledge: { loadedAt: number } | null; stamp: string | null }> {
  // The brand the advisor speaks for is the shop this dashboard syncs.
  const shop = await getShop();
  const toolsOn = process.env.STOREFRONT_CHAT_TOOLS !== "off";
  const reader = { selectAll: (table: string, filters: object, columns: string) => supabaseSelectAll(db, table, filters, columns) };
  // Read BEFORE the sources: a change made while they load moves it again, and
  // the next check rebuilds. Unreadable: null, and this agent is never renewed.
  const stamp = shop
    ? await readSourceStamp((table: string, filters: object, columns: string, options?: object) => supabaseSelect(db, table, filters, columns, options), shop.id).catch(() => null)
    : null;
  const [company, catalogue, knowledge] = shop
    ? await Promise.all([
        loadCompany(db, shop.id),
        toolsOn ? loadCatalogue(reader, shop.id) : null,
        // Policy/FAQ failures degrade to explicit unavailable results, not guessed facts.
        toolsOn ? loadKnowledge(reader, shop.id).catch(() => { console.warn("[storefront chat] knowledge load failed"); return null; }) : null,
      ])
    : [{}, null, null];
  const consultation = toolsOn && shop ? await buildAdvisor(reader, shop.id, catalogue as never) : null;
  const llm = createOpenAIClient({
    apiKey: process.env.OPENAI_API_KEY,
    fetchImpl: storefrontFetch(positiveInt(process.env.STOREFRONT_CHAT_TIMEOUT_MS, DEFAULT_TIMEOUT_MS)),
    sleepImpl: noRetryWait,
  });
  const agent = createLlmAgent({
    client: llm,
    model,
    company,
    catalogue,
    knowledge,
    readProductPolicies: toolsOn && shop ? createProductPolicyReader(reader, shop.id) : null,
    readShopping: toolsOn ? createShoppingReader(reader) : null,
    readNamedCodes: toolsOn ? createNamedCodeReader(reader) : null,
    readRoutineCode: toolsOn ? createRoutineCodeReader(reader) : null,
    readPublicPromotions: toolsOn && shop ? createPublicPromotionReader(reader, { shopId: shop.id, catalogueShopDomain: loadConfig(process.env as Record<string, string | undefined>).shopDomain, allowedShops: parseAllowedShops(process.env.STOREFRONT_CHAT_ALLOWED_SHOPS) }) : null,
    // The shop whose prices the catalogue holds, so its currency is known:
    // Buy X Get Y spend thresholds carry none of their own.
    catalogueShopDomain: loadConfig(process.env as Record<string, string | undefined>).shopDomain,
    currency: process.env.STOREFRONT_CHAT_CURRENCY || "EUR",
    advisor: consultation?.advisor ?? null,
    productKnowledge: consultation?.productKnowledge ?? null,
    repurchaseOpening: consultation?.repurchaseOpening ?? null,
    // One order's status by its number (order-status-repository.mjs), on the
    // shop whose orders are synced. On unless STOREFRONT_CHAT_ORDER_STATUS=off.
    readOrder: toolsOn && process.env.STOREFRONT_CHAT_ORDER_STATUS !== "off" ? orderReader(db) : null,
    orderShopDomain: loadConfig(process.env as Record<string, string | undefined>).shopDomain,
  });
  // A degraded agent (no knowledge, no catalogue) is rebuilt at the next check, never renewed.
  const complete = Boolean(shop) && (!toolsOn || (catalogue && knowledge));
  return { agent, knowledge: (knowledge as { loadedAt: number } | null) ?? null, stamp: complete ? stamp : null };
}

export async function handleStorefrontChat(
  shopDomain: string,
  request: StorefrontChatRequest,
  identity: StorefrontIdentity = ANONYMOUS
): Promise<StorefrontChatResult> {
  const db = client();
  const retention = retentionDays();
  const capsRead = chatCaps(shopDomain);
  // The turn's latency, as the customer waits it: from the request to the reply (storefront_agent_turns).
  const startedAt = Date.now();
  // The turn's analytics row id, handed to the widget so the customer's 👍 / 👎 names it.
  const turnId = crypto.randomUUID();

  // THE CUSTOMER IS WAITING, so nothing waits that need not. The agent (and on
  // a cold start, the catalogue) loads while the session is read; the count and
  // the history are one round trip together; the question is logged while the
  // model is already thinking.
  const agentReady = currentAgent();
  agentReady.catch(() => {}); // awaited below; never an unhandled rejection meanwhile

  let session = await findOrOpenSession(db, shopDomain, request, retention);
  const caps = await capsRead;
  if (session.turn_count >= caps.session) return { ok: false, status: 429, code: "session_limit" };

  const since = new Date(Date.now() - DAY_MS).toISOString();
  const [today, recent] = await Promise.all([
    supabaseRpc(db, STOREFRONT_CHAT_RPC.USER_MESSAGES_SINCE, { p_shop_domain: shopDomain, p_since: since }),
    supabaseSelect(db, STOREFRONT_CHAT_T.MESSAGES, { session_id: session.id }, "role,content,context", {
      order: "created_at.desc",
      limit: HISTORY_MESSAGES,
    }) as Promise<{ role: "user" | "assistant"; content: string; context: Record<string, unknown> | null }[]>,
  ]);
  if (Number(today) >= caps.daily) return { ok: false, status: 429, code: "daily_limit" };
  // A follow-up message (routine-flow.mjs) is stored with its reply: the model
  // sees both, so it knows what the app asked.
  let history = recent.reverse().map((row) => {
    const followUp = (row.context?.follow_up as { text?: unknown } | undefined)?.text;
    return typeof followUp === "string" && followUp ? { ...row, content: `${row.content}\n\n${followUp}` } : row;
  });
  if (!mayContinue(identityOfHistory(history), identity)) {
    // Someone else's conversation: theirs stays untouched, this one starts afresh.
    session = await openSession(db, shopDomain, request, retention);
    history = [];
  }
  // The repurchase message answered (owner, 2026-10-29): stored as the new conversation's first row.
  if (request.opening && !history.length && identity.kind === "customer") {
    const opening = await openingMessage(db, shopDomain, request.context.locale, identity);
    if (opening) {
      await supabaseInsert(db, STOREFRONT_CHAT_T.MESSAGES, [{ session_id: session.id, ...opening, model: null }], { returning: "minimal" });
      history = [opening];
    }
  }
  // « les deux », « l'autre », a clarification just asked: folded from the log.
  const refs = refsFromHistory(history);
  // The consultation so far: profile, mode, questions already asked.
  const advisorState = advisorStateFromHistory(history);

  // Logged whatever happens to the reply, so a failed turn still leaves the question.
  const logged = Promise.all([
    supabaseInsert(db, STOREFRONT_CHAT_T.MESSAGES, [
      { session_id: session.id, role: "user", content: request.message, action: request.action, context: request.context },
    ]),
    supabaseRpc(db, STOREFRONT_CHAT_RPC.RECORD_TURN, { p_session: session.id }),
  ]);
  logged.catch(() => {}); // awaited below

  let reply;
  try {
    const agent = await agentReady;
    reply = await agent.respond({
      message: request.message,
      action: request.action,
      context: request.context,
      history,
      refs,
      choice: request.choice,
      cart: request.cart ?? null,
      shopDomain,
      advisorState,
      conversationRef: session.id,
      purchases: purchasesLoader(db, identity, shopDomain),
    });
  } catch (error) {
    const [stored] = await logged;
    if (!(error instanceof StorefrontAgentError)) throw error;
    // The question is logged; the widget offers « Réessayer ».
    console.warn("[storefront chat] agent unavailable", error.message);
    recordTurn(db, turnRecord({
      shopDomain,
      conversationId: session.id,
      userMessageId: messageIdOf(stored),
      startedAt,
      latencyMs: Date.now() - startedAt,
      action: request.action,
      opening: Boolean(request.opening),
      error: { code: failureCode(error) },
    }));
    return { ok: false, status: 503, code: "unavailable" };
  }
  const [stored] = await logged;

  const followUp = ("followUp" in reply && reply.followUp ? reply.followUp : null) as StorefrontFollowUp | null;
  await supabaseInsert(db, STOREFRONT_CHAT_T.MESSAGES, [
    {
      session_id: session.id,
      role: "assistant",
      content: reply.text,
      // What it showed, and how long each model call and which tool calls took
      // it there: enough to see where a slow reply spent its time.
      context: {
        products: reply.products.map((p: StorefrontProductCard) => p.url),
        // The conversation memory: what this answer recommended and mentioned,
        // and how the question it answered was resolved (incl. a pending
        // clarification). The next turn's « les deux » reads these.
        ...("refs" in reply && reply.refs ? { refs: reply.refs } : {}),
        ...("resolution" in reply && reply.resolution ? { resolution: reply.resolution } : {}),
        // The consultation's memory: profile (value, source, confidence), mode,
        // questions asked, last advice. The next turn folds it back.
        ...("advisor" in reply && reply.advisor ? { advisor: reply.advisor } : {}),
        ...("trace" in reply && reply.trace ? { trace: reply.trace } : {}),
        ...("replyLanguage" in reply && reply.replyLanguage ? { replyLanguage: reply.replyLanguage } : {}),
        ...(followUp ? { follow_up: { text: followUp.text, products: followUp.products.map((p) => p.url), choices: followUp.choices.map((c) => c.value) } } : {}),
        // What « Oui, ajouter » asked the widget to add (counts only: the products are the advice's).
        ...("cart" in reply && reply.cart ? { cart_add: (reply.cart as StorefrontCartItems).add.length } : {}),
        // Order lookups this turn: the next turn counts them against the conversation's limit.
        ...("orderLookups" in reply && reply.orderLookups ? { order_lookups: reply.orderLookups } : {}),
        // Whose conversation this is (an HMAC ref): the next turn checks it.
        ...(identity.kind === "customer" ? { identity: identity.ref } : {}),
      },
      model: reply.model,
      input_tokens: reply.usage?.inputTokens ?? null,
      output_tokens: reply.usage?.outputTokens ?? null,
    },
  ], { returning: 'minimal' });

  recordAdvisoryEvents(db, shopDomain, "events" in reply && Array.isArray(reply.events) ? reply.events : []);
  recordTurn(db, turnRecord({
    id: turnId,
    shopDomain,
    conversationId: session.id,
    userMessageId: messageIdOf(stored),
    startedAt,
    latencyMs: Date.now() - startedAt,
    action: request.action,
    opening: Boolean(request.opening),
    reply: reply as object,
  }));
  if ("routine" in reply && reply.routine) recordRoutine(db, shopDomain, reply.routine as object);
  if ("routineAdded" in reply && typeof reply.routineAdded === "string") markRoutineAdded(db, shopDomain, reply.routineAdded);

  const choices = ("choices" in reply && Array.isArray(reply.choices) ? reply.choices : []) as StorefrontChoice[];
  const contact = ("contact" in reply && reply.contact ? reply.contact : null) as StorefrontContact | null;
  const routineCart = ("routineCart" in reply && reply.routineCart ? reply.routineCart : null) as StorefrontCartItems | null;
  const cart = ("cart" in reply && reply.cart ? reply.cart : null) as StorefrontCartItems | null;
  const routineView = ("routineView" in reply && reply.routineView ? reply.routineView : null) as StorefrontRoutineView | null;
  return { ok: true, sessionId: session.session_token, conversationId: session.id, turnId, reply: { text: reply.text, products: reply.products, choices, ...(followUp ? { followUp } : {}), ...(contact ? { contact } : {}), ...(routineCart ? { routineCart } : {}), ...(routineView ? { routineView } : {}), ...(cart ? { cart } : {}), ...("layout" in reply && reply.layout === "routine" ? { layout: "routine" as const } : {}) } };
}

/**
 * The chat for a signed-in customer (owner, 2026-10-29): their favourite product in its repurchase window,
 * under the greeting (repurchase-opening.mjs). Nothing for an anonymous visitor (purchase history off means
 * every visitor is). It writes nothing, so it answers fast and the widget can ask before the chat is opened:
 * the conversation is stored only when the customer answers (`openingMessage`, from the chat route).
 */
export async function handleStorefrontOpening(
  shopDomain: string,
  request: { sessionToken: string | null; context: StorefrontChatRequest["context"] },
  identity: StorefrontIdentity = ANONYMOUS
): Promise<{ reply: { text: string; products: StorefrontProductCard[]; choices: StorefrontChoice[] } } | null> {
  if (identity.kind !== "customer") return null;
  const db = client();
  const opened = await openingFor(db, shopDomain, request.context.locale, identity);
  return opened ? { reply: { text: opened.text, products: opened.products, choices: opened.choices as StorefrontChoice[] } } : null;
}

async function openingFor(db: ReturnType<typeof client>, shopDomain: string, locale: string | null, identity: StorefrontIdentity) {
  const agent = await currentAgent();
  if (identity.kind !== "customer" || !("opening" in agent)) return null;
  return agent.opening({ purchases: purchasesLoader(db, identity, shopDomain), locale, shopDomain });
}

/**
 * The opening message the customer is answering, as the conversation's first assistant row: what the model
 * sees next, and the cart question pending (`context.advisor.flow`) so « Oui » adds the product. Made again
 * here (the purchase summary is cached 10 minutes), never taken from the browser.
 */
async function openingMessage(db: ReturnType<typeof client>, shopDomain: string, locale: string | null, identity: StorefrontIdentity) {
  const opened = await openingFor(db, shopDomain, locale, identity).catch(() => null);
  if (!opened || identity.kind !== "customer") return null;
  return {
    role: "assistant" as const,
    content: opened.text,
    context: {
      products: opened.products.map((p: StorefrontProductCard) => p.url),
      opening: { kind: "repurchase", product_id: opened.product_id, ...opened.trace },
      advisor: opened.advisor,
      identity: identity.ref,
    } as Record<string, unknown>,
  };
}

/**
 * Advisory analytics (advisory_events), written after the reply and never
 * waited for: a failed write costs a data point, not the customer's answer.
 */
export function recordAdvisoryEvents(db: ReturnType<typeof client>, shopDomain: string, events: object[]) {
  if (!events.length) return;
  supabaseInsert(db, ADVISOR_T.EVENTS, events.map((e) => ({ ...e, shop_domain: shopDomain }))).catch((error: unknown) => {
    console.warn("[storefront chat] advisory events not recorded", error instanceof Error ? error.message : error);
  });
}

/**
 * A personalised routine the builder finished (advisor_routines): anonymous, for
 * statistics. Written after the reply and never waited for, like the events.
 */
export function recordRoutine(db: ReturnType<typeof client>, shopDomain: string, routine: object) {
  supabaseInsert(db, ADVISOR_T.ROUTINES, [{ ...routine, shop_domain: shopDomain }], { returning: "minimal" }).catch((error: unknown) => {
    console.warn("[storefront chat] routine not recorded", error instanceof Error ? error.message : error);
  });
}

/** The routine added to the cart: « Oui, ajouter », or the widget's « Ajouter la routine au panier ». The first time only. */
export function markRoutineAdded(db: ReturnType<typeof client>, shopDomain: string, ref: string) {
  return supabaseUpdate(db, ADVISOR_T.ROUTINES, { ref, shop_domain: shopDomain, added_to_cart_at: { operator: "is", value: "null" } }, { added_to_cart_at: new Date().toISOString() }, { returning: "minimal" }).catch((error: unknown) => {
    console.warn("[storefront chat] routine cart not recorded", error instanceof Error ? error.message : error);
  });
}

/** The widget's « Ajouter la routine au panier », through the signed event route. */
export async function recordRoutineAdded(shopDomain: string, ref: string) {
  await markRoutineAdded(client(), shopDomain, ref);
}

/** The id of the customer message just stored (a representation insert returns its rows). */
function messageIdOf(rows: unknown): string | null {
  const id = Array.isArray(rows) ? (rows[0] as { id?: unknown } | undefined)?.id : null;
  return typeof id === "string" ? id : null;
}

/**
 * The turn's analytics row (storefront_agent_turns, turn-metrics.mjs): written
 * after the reply and never waited for, like the events. No words.
 */
export function recordTurn(db: ReturnType<typeof client>, row: object) {
  supabaseInsert(db, STOREFRONT_AGENT_T.TURNS, [row], { returning: "minimal" }).catch((error: unknown) => {
    console.warn("[storefront chat] turn not recorded", error instanceof Error ? error.message : error);
  });
}

/**
 * The chat panel opened (storefront_agent_opens), through the signed event
 * route. The id is the widget's own for that opening, so a beacon sent twice is
 * one row; the conversation is named only when the token is this shop's.
 */
export async function recordChatOpen(shopDomain: string, openId: string, sessionToken: string | null) {
  const db = client();
  const rows = sessionToken
    ? ((await supabaseSelect(db, STOREFRONT_CHAT_T.SESSIONS, { session_token: sessionToken, shop_domain: shopDomain }, "id", { limit: 1 })) as { id: string }[])
    : [];
  await supabaseUpsert(db, STOREFRONT_AGENT_T.OPENS, [{ id: openId, shop_domain: shopDomain, conversation_id: rows[0]?.id ?? null }], "id", { returning: "minimal" });
}

/**
 * The customer's 👍 / 👎 on a reply (storefront_agent_turns.feedback), through
 * the signed event route. Only a turn of the conversation this browser holds,
 * on the signed shop, is rated; a second click replaces the first.
 */
export async function recordFeedback(shopDomain: string, sessionToken: string, turnId: string, rating: "up" | "down") {
  const db = client();
  const rows = (await supabaseSelect(db, STOREFRONT_CHAT_T.SESSIONS, { session_token: sessionToken, shop_domain: shopDomain }, "id", { limit: 1 })) as { id: string }[];
  if (!rows[0]) return false;
  await supabaseUpdate(
    db,
    STOREFRONT_AGENT_T.TURNS,
    { id: turnId, conversation_id: rows[0].id, shop_domain: shopDomain },
    { feedback: rating, feedback_at: new Date().toISOString() },
    { returning: "minimal" }
  );
  return true;
}

/** A card click from the widget, through the signed event route. */
export async function recordProductClick(shopDomain: string, sessionToken: string, productId: string, eventType: "product_clicked" | "added_to_cart" = "product_clicked") {
  const db = client();
  const rows = (await supabaseSelect(db, STOREFRONT_CHAT_T.SESSIONS, { session_token: sessionToken, shop_domain: shopDomain }, "id", { limit: 1 })) as { id: string }[];
  if (!rows[0]) return false;
  recordAdvisoryEvents(db, shopDomain, [
    { channel: "storefront_chat", conversation_ref: rows[0].id, event_type: eventType, playbook_key: null, product_ids: [productId], payload: {} },
  ]);
  return true;
}

/** Every lookup is logged in data_access_events; a lookup that cannot be logged is not used. */
function orderReader(db: ReturnType<typeof client>) {
  return createOrderStatusReader({
    select: (table: string, filters: object, columns: string, options?: object) =>
      supabaseSelect(db, table, filters, columns, options) as Promise<object[]>,
    logAccess: (row: object) => recordDataAccessEvent(db, row),
  });
}

/** A customer's summary is reused for this long: a consultation is minutes, a new order changes little. */
const PURCHASE_TTL_MS = 10 * 60 * 1000;
const PURCHASE_CACHE_MAX = 500;
const purchaseCache = new Map<string, { at: number; summary: Promise<object | null> }>();

function purchasesLoader(db: ReturnType<typeof client>, identity: StorefrontIdentity, shopDomain: string) {
  if (identity.kind !== "customer") return null;
  const lookup = createPurchaseSummaryLookup(
    createPurchaseSummaryReader({
      select: (table: string, filters: object, columns: string, options?: object) =>
        supabaseSelect(db, table, filters, columns, options) as Promise<object[]>,
      logAccess: (row: object) => recordDataAccessEvent(db, row),
    })
  );
  return () => {
    const cached = purchaseCache.get(identity.ref);
    if (cached && Date.now() - cached.at < PURCHASE_TTL_MS) return cached.summary;
    const summary = lookup(identity, shopDomain) as Promise<object | null>;
    // A failed read is not remembered: the next turn asks again.
    summary.catch(() => purchaseCache.delete(identity.ref));
    if (purchaseCache.size >= PURCHASE_CACHE_MAX) purchaseCache.delete(purchaseCache.keys().next().value as string);
    purchaseCache.set(identity.ref, { at: Date.now(), summary });
    return summary;
  };
}

async function findOrOpenSession(
  db: ReturnType<typeof client>,
  shopDomain: string,
  request: StorefrontChatRequest,
  retentionDays: number
): Promise<SessionRow> {
  if (request.sessionToken) {
    const rows = (await supabaseSelect(
      db,
      STOREFRONT_CHAT_T.SESSIONS,
      { session_token: request.sessionToken, shop_domain: shopDomain, status: "active" },
      "id,session_token,turn_count",
      { limit: 1 }
    )) as SessionRow[];
    if (rows[0]) return rows[0];
  }
  return openSession(db, shopDomain, request, retentionDays);
}

async function openSession(
  db: ReturnType<typeof client>,
  shopDomain: string,
  request: StorefrontChatRequest,
  retentionDays: number
): Promise<SessionRow> {
  // A new session is the cheap moment to apply retention: once per conversation, not per message.
  await supabaseRpc(db, STOREFRONT_CHAT_RPC.PURGE, {
    p_before: new Date(Date.now() - retentionDays * DAY_MS).toISOString(),
  });

  const [created] = (await supabaseInsert(db, STOREFRONT_CHAT_T.SESSIONS, [
    { shop_domain: shopDomain, locale: request.context.locale },
  ])) as SessionRow[];
  return created;
}
