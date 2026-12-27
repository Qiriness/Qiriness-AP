"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { boldRuns, facetCounts, filterConversations } from "../../../scripts/lib/storefront-chat/conversation-view.mjs";
import { FilterMenu, type FilterOption } from "@/components/tickets/FilterMenu";
import { AlertIcon, ChatIcon, CloseIcon, ExternalLinkIcon, SearchIcon, SparkleIcon, UserIcon } from "@/components/icons";
import { useLocale, useT } from "@/lib/i18n/client";
import { formatDate, formatMoney, formatNumber, formatRelative } from "@/lib/i18n/format";
import { useShop } from "@/lib/shop-context";
import type { Translate } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/locales";
import type {
  ConversationDetail,
  ConversationFlag,
  ConversationList,
  ConversationProduct,
  ConversationRow,
  ConversationTurn,
  TranscriptEntry,
} from "@/lib/storefront-conversation-types";
import styles from "./StorefrontChatsView.module.css";

const FLAGS: ConversationFlag[] = ["failed", "escalated", "order", "carted", "routine", "rated", "signedIn"];
const ALL = "all";
const DATE_TIME: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" };

type DetailState = { status: "idle" } | { status: "loading" } | { status: "error"; notFound: boolean } | { status: "ready"; detail: ConversationDetail };

/**
 * Storefront Agent → Chat history. Two panes like the ticket queue: the chats
 * as cards on the left, the open one on the right with a Conversation | Activity
 * switch. Read-only: no category, assignment, priority or status here.
 */
export function StorefrontChatsView({
  list,
  error,
  days,
  search,
  periods,
  initialSelected,
}: {
  list: ConversationList | null;
  error: string | null;
  days: number;
  search: string;
  periods: number[];
  initialSelected: string | null;
}) {
  const t = useT();
  const locale = useLocale();
  const rows = useMemo(() => list?.rows ?? [], [list]);
  const [intent, setIntent] = useState<string>(ALL);
  const [language, setLanguage] = useState<string>(ALL);
  const [flag, setFlag] = useState<string>(ALL);
  const [query, setQuery] = useState(search);
  const [selected, setSelected] = useState<string | null>(initialSelected);
  const [detail, setDetail] = useState<DetailState>({ status: "idle" });
  const [cache] = useState(() => new Map<string, ConversationDetail>());

  const facets = useMemo(() => facetCounts(rows), [rows]);
  const shown = useMemo(
    () =>
      filterConversations(rows, {
        intent: intent === ALL ? null : intent,
        language: language === ALL ? null : language,
        flags: flag === ALL ? [] : [flag],
      }) as ConversationRow[],
    [rows, intent, language, flag]
  );

  const open = useCallback((id: string | null) => {
    setSelected(id);
    const params = new URLSearchParams(window.location.search);
    if (id) params.set("id", id);
    else params.delete("id");
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, []);

  useEffect(() => {
    if (!selected) {
      setDetail({ status: "idle" });
      return;
    }
    const cached = cache.get(selected);
    if (cached) {
      setDetail({ status: "ready", detail: cached });
      return;
    }
    let live = true;
    setDetail({ status: "loading" });
    fetch(`/api/storefront-agent/conversations/${encodeURIComponent(selected)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!live) return;
        if (!response.ok) {
          setDetail({ status: "error", notFound: response.status === 404 });
          return;
        }
        const body = (await response.json()) as ConversationDetail;
        cache.set(selected, body);
        if (live) setDetail({ status: "ready", detail: body });
      })
      .catch(() => live && setDetail({ status: "error", notFound: false }));
    return () => {
      live = false;
    };
  }, [selected, cache]);

  const hrefWith = (next: { days?: number; q?: string }) => {
    const params = new URLSearchParams();
    const d = next.days ?? days;
    const q = next.q ?? search;
    if (d !== 30) params.set("days", String(d));
    if (q) params.set("q", q);
    const qs = params.toString();
    return `/storefront-agent/conversations${qs ? `?${qs}` : ""}`;
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    window.location.assign(hrefWith({ q: query.trim() }));
  };

  const intentOptions: FilterOption<string>[] = [
    { value: ALL, label: t("storefrontChats.filter.all"), count: rows.length },
    ...Object.entries(facets.intents as Record<string, number>)
      .sort((a, b) => b[1] - a[1])
      .map(([key, count]) => ({ value: key, label: t(`storefrontAgent.intent.${key}`), count })),
  ];
  const languageOptions: FilterOption<string>[] = [
    { value: ALL, label: t("storefrontChats.filter.all"), count: rows.length },
    ...Object.entries(facets.languages as Record<string, number>)
      .sort((a, b) => b[1] - a[1])
      .map(([key, count]) => ({ value: key, label: key.toUpperCase(), count })),
  ];
  const flagOptions: FilterOption<string>[] = [
    { value: ALL, label: t("storefrontChats.filter.all"), count: rows.length },
    ...FLAGS.map((key) => ({ value: key, label: t(`storefrontChats.flag.${key}`), count: (facets.flags as Record<string, number>)[key] ?? 0 })),
  ];

  return (
    <section className={styles.section}>
      <header className={styles.pageHeader}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>
            {t("storefrontChats.title")} · {t("storefrontChats.subtitle")}
          </h1>
          {list ? (
            <dl className={styles.metrics}>
              <div className={styles.metric}>
                <dt>{t("storefrontChats.metric.chats")}</dt>
                <dd>{formatNumber(list.total, locale)}</dd>
              </div>
              {list.keptFrom ? (
                <div className={styles.metric}>
                  <dt>{t("storefrontChats.metric.keptFrom")}</dt>
                  <dd>{formatDate(list.keptFrom, locale)}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
        <div className={styles.toolbar}>
          <nav className={styles.periods} aria-label={t("storefrontChats.period")}>
            {periods.map((n) => (
              <Link key={n} href={hrefWith({ days: n })} className={`${styles.period} ${n === days ? styles.periodActive : ""}`} aria-current={n === days ? "page" : undefined}>
                {n === 365 ? t("storefrontChats.period.year") : t("storefrontChats.period.days", { n })}
              </Link>
            ))}
          </nav>
          <form className={styles.search} role="search" onSubmit={submitSearch}>
            <SearchIcon size={15} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("storefrontChats.searchPlaceholder")}
              aria-label={t("storefrontChats.search")}
              maxLength={200}
            />
            {search ? (
              <Link href={hrefWith({ q: "" })} className={styles.clearSearch} aria-label={t("storefrontChats.clearSearch")} title={t("storefrontChats.clearSearch")}>
                <CloseIcon size={14} />
              </Link>
            ) : null}
          </form>
          <FilterMenu label={t("storefrontChats.filter.intent")} value={intent} options={intentOptions} onChange={setIntent} />
          <FilterMenu label={t("storefrontChats.filter.language")} value={language} options={languageOptions} onChange={setLanguage} />
          <FilterMenu label={t("storefrontChats.filter.show")} value={flag} options={flagOptions} onChange={setFlag} />
        </div>
        {list?.truncated ? <p className={styles.notice}>{t("storefrontChats.truncated", { shown: rows.length, total: list.total })}</p> : null}
      </header>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        <div className={`${styles.workspace} ${selected ? styles.hasSelection : ""}`}>
          <aside className={styles.queue} aria-label={t("storefrontChats.list")}>
            <div className={styles.queueHeader}>
              <h2>{t("storefrontChats.list")}</h2>
              <p>{t("storefrontChats.listCount", { shown: shown.length, total: rows.length })}</p>
            </div>
            {shown.length ? (
              <ul className={styles.list}>
                {shown.map((row) => (
                  <li key={row.id}>
                    <ChatCard row={row} selected={row.id === selected} onOpen={() => open(row.id)} t={t} locale={locale} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.empty}>{rows.length ? t("storefrontChats.emptyFiltered") : t("storefrontChats.empty")}</p>
            )}
          </aside>
          <div className={styles.detail}>
            {detail.status === "idle" ? (
              <p className={styles.placeholder}>
                <ChatIcon size={28} />
                {t("storefrontChats.pick")}
              </p>
            ) : detail.status === "loading" ? (
              <p className={styles.placeholder}>{t("storefrontChats.loading")}</p>
            ) : detail.status === "error" ? (
              <p className={styles.error} role="alert">
                {detail.notFound ? t("storefrontChats.notFound") : t("storefrontChats.detailFailed")}
              </p>
            ) : (
              <ChatDetail detail={detail.detail} onBack={() => open(null)} t={t} locale={locale} />
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function ChatCard({ row, selected, onOpen, t, locale }: { row: ConversationRow; selected: boolean; onOpen: () => void; t: Translate; locale: Locale }) {
  const tone = row.failed > 0 ? "failed" : row.escalated ? "escalated" : row.orders.length ? "order" : "plain";
  return (
    <button type="button" className={`${styles.card} ${styles[`tone_${tone}`]} ${selected ? styles.cardSelected : ""}`} onClick={onOpen} aria-current={selected ? "true" : undefined}>
      <span className={styles.cardTop}>
        <span className={styles.who}>
          {row.signedIn ? <UserIcon size={14} /> : null}
          {row.signedIn ? t("storefrontChats.signedIn") : t("storefrontChats.anonymous")}
          {row.language ? <span className={styles.lang}>{row.language.toUpperCase()}</span> : null}
          {row.country ? <span className={styles.lang}>{row.country}</span> : null}
        </span>
        <time className={styles.when} dateTime={row.lastActivityAt} title={formatDate(row.lastActivityAt, locale, DATE_TIME)}>
          {formatRelative(row.lastActivityAt, locale)}
        </time>
      </span>
      <span className={styles.subject}>
        {row.firstQuestion ?? (row.firstAction ? actionLabel(row.firstAction, t) : t("storefrontChats.noQuestion"))}
      </span>
      <span className={styles.cardBottom}>
        <span className={styles.intents}>
          {row.intents.slice(0, 2).map((intent) => (
            <span key={intent} className={styles.intent}>
              {t(`storefrontAgent.intent.${intent}`)}
            </span>
          ))}
          <span className={styles.count}>{row.questions === 1 ? t("storefrontChats.question") : t("storefrontChats.questions", { n: row.questions })}</span>
        </span>
        <span className={styles.marks}>
          {row.failed > 0 ? <Mark kind="failed" label={`${t("storefrontChats.flag.failed")} (${row.failed})`} /> : null}
          {row.escalated ? <Mark kind="escalated" label={t("storefrontChats.flag.escalated")} /> : null}
          {row.routine ? <Mark kind="routine" label={t("storefrontChats.flag.routine")} /> : null}
          {row.carted > 0 ? <Mark kind="carted" label={`${t("storefrontChats.flag.carted")} (${row.carted})`} /> : null}
          {row.orders.length ? <Mark kind="order" label={`${t("storefrontChats.flag.order")} ${row.orders.map((o) => o.name).join(", ")}`} /> : null}
          {row.ratedUp ? <span title={t("storefrontChats.feedback.up")}>👍</span> : null}
          {row.ratedDown ? <span title={t("storefrontChats.feedback.down")}>👎</span> : null}
        </span>
      </span>
    </button>
  );
}

const MARK_TEXT: Record<string, string> = { failed: "!", escalated: "SC", routine: "R", carted: "🛒", order: "€" };

function Mark({ kind, label }: { kind: string; label: string }) {
  return (
    <span className={`${styles.mark} ${styles[`mark_${kind}`]}`} title={label} aria-label={label} role="img">
      {MARK_TEXT[kind]}
    </span>
  );
}

/** A quick action's name; an action this page has no words for shows as its code. */
function actionLabel(action: string, t: Translate) {
  const key = `storefrontChats.action.${action}`;
  const label = t(key);
  return label === key ? action : label;
}

function pageLabel(type: string | null, t: Translate) {
  const known = ["home", "product", "collection", "cart", "search"];
  return t(`storefrontChats.page.${type && known.includes(type) ? type : "other"}`);
}

function ChatDetail({ detail, onBack, t, locale }: { detail: ConversationDetail; onBack: () => void; t: Translate; locale: Locale }) {
  const [tab, setTab] = useState<"conversation" | "activity">("conversation");
  const shop = useShop();
  const productHref = (handle: string) => (shop.storefrontUrl ? `${shop.storefrontUrl.replace(/\/$/, "")}/products/${encodeURIComponent(handle)}` : null);
  const firstQuestion = detail.entries.find((e) => e.kind === "question");
  const productsShown = new Set(
    detail.entries.flatMap((e) => (e.kind === "reply" ? [...e.products, ...(e.followUp?.products ?? [])].map((p) => p.handle) : []))
  ).size;
  const intents = [...new Set(detail.turns.map((x) => x.turn?.intent).filter(Boolean))] as string[];
  const start = detail.startPage;

  return (
    <article className={styles.chat}>
      <header className={styles.chatHeader}>
        <button type="button" className={styles.back} onClick={onBack}>
          ← {t("storefrontChats.back")}
        </button>
        <p className={styles.eyebrow}>
          {t("storefrontChats.chat")} · <span className={styles.mono}>{detail.session.id.slice(0, 8)}</span>
        </p>
        <h2 className={styles.chatTitle}>{firstQuestion && firstQuestion.kind === "question" ? firstQuestion.text : t("storefrontChats.noQuestion")}</h2>
        <p className={styles.chatMeta}>
          <span>{detail.signedIn ? t("storefrontChats.signedIn") : t("storefrontChats.anonymous")}</span>
          {detail.session.locale ? <span>{detail.session.locale.toUpperCase()}</span> : null}
          {detail.country ? <span>{detail.country}</span> : null}
          <span>
            {t("storefrontChats.started", { when: formatDate(detail.session.createdAt, locale, DATE_TIME) })} ·{" "}
            {t("storefrontChats.lastActivity", { when: formatRelative(detail.session.lastActivityAt, locale) })}
          </span>
          {start ? (
            <span>
              {t("storefrontChats.from", {
                page: start.product?.title ?? pageLabel(start.type, t),
              })}
              {start.path && shop.storefrontUrl ? (
                <a className={styles.inlineLink} href={`${shop.storefrontUrl.replace(/\/$/, "")}${start.path}`} target="_blank" rel="noreferrer">
                  <ExternalLinkIcon size={13} />
                </a>
              ) : null}
            </span>
          ) : null}
        </p>
        <div className={styles.chips}>
          {intents.map((intent) => (
            <span key={intent} className={styles.chip}>
              {t(`storefrontAgent.intent.${intent}`)}
            </span>
          ))}
          {detail.outcome.failed ? (
            <span className={`${styles.chip} ${styles.chipFailed}`}>
              {t("storefrontChats.flag.failed")} · {detail.outcome.failed}
            </span>
          ) : null}
          {detail.outcome.escalated ? <span className={`${styles.chip} ${styles.chipEscalated}`}>{t("storefrontChats.flag.escalated")}</span> : null}
        </div>
        <dl className={styles.strip}>
          <div>
            <dt>{t("storefrontChats.strip.orders")}</dt>
            <dd>
              {detail.orders.length
                ? detail.orders.map((o) => (
                    <Link key={o.id} href={`/orders/${o.id}`} className={styles.orderLink}>
                      {o.name}
                      {o.total !== null && o.currency ? ` · ${formatMoney(o.total, o.currency, locale)}` : ""}
                      {o.cancelled ? ` (${t("storefrontChats.cancelled")})` : ""}
                    </Link>
                  ))
                : t("storefrontChats.strip.none")}
            </dd>
          </div>
          <div>
            <dt>{t("storefrontChats.strip.products")}</dt>
            <dd>{formatNumber(productsShown, locale)}</dd>
          </div>
          <div>
            <dt>{t("storefrontChats.strip.carted")}</dt>
            <dd>{formatNumber(detail.outcome.carted, locale)}</dd>
          </div>
          {detail.outcome.routine ? (
            <div>
              <dt>{t("storefrontChats.strip.routine")}</dt>
              <dd>{t("storefrontChats.yes")}</dd>
            </div>
          ) : null}
          <div>
            <dt>{t("storefrontChats.strip.cost")}</dt>
            <dd>
              {detail.totals.costUsd === null ? "—" : formatMoney(detail.totals.costUsd, "USD", locale, { maximumFractionDigits: 3 })}
              {detail.totals.unpriced ? <span className={styles.subtle}> ({t("storefrontChats.strip.costUnpriced")})</span> : null}
            </dd>
          </div>
        </dl>
        <div className={styles.tabs} role="tablist">
          {(["conversation", "activity"] as const).map((key) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={`${styles.tab} ${tab === key ? styles.tabActive : ""}`} onClick={() => setTab(key)}>
              {t(`storefrontChats.tab.${key}`)}
            </button>
          ))}
        </div>
      </header>
      <div className={styles.chatBody}>
        {tab === "conversation" ? (
          <ol className={styles.messages}>
            {detail.entries.map((entry) => (
              <TranscriptItem key={entry.id} entry={entry} t={t} locale={locale} productHref={productHref} />
            ))}
          </ol>
        ) : (
          <ActivityTable turns={detail.turns} t={t} locale={locale} />
        )}
      </div>
    </article>
  );
}

function Text({ text }: { text: string }) {
  return (
    <p className={styles.body}>
      {boldRuns(text).map((run: { text: string; bold: boolean }, i: number) => (run.bold ? <strong key={i}>{run.text}</strong> : <span key={i}>{run.text}</span>))}
    </p>
  );
}

function ProductList({ products, productHref }: { products: ConversationProduct[]; productHref: (handle: string) => string | null }) {
  return (
    <ul className={styles.products}>
      {products.map((p) => {
        const href = productHref(p.handle);
        const label = p.title ?? p.handle;
        return (
          <li key={p.handle}>
            {href ? (
              <a href={href} target="_blank" rel="noreferrer" className={styles.product}>
                {label} <ExternalLinkIcon size={12} />
              </a>
            ) : (
              <span className={styles.product}>{label}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function TranscriptItem({
  entry,
  t,
  locale,
  productHref,
}: {
  entry: TranscriptEntry;
  t: Translate;
  locale: Locale;
  productHref: (handle: string) => string | null;
}) {
  if (entry.kind === "noReply") {
    return (
      <li className={`${styles.message} ${styles.noReply}`}>
        <span className={`${styles.avatar} ${styles.avatarFailed}`}>
          <AlertIcon size={15} />
        </span>
        <p className={styles.noReplyText}>
          {entry.errorCode ? t("storefrontChats.noReplyWhy", { reason: t(`storefrontAgent.error.${entry.errorCode}`) }) : t("storefrontChats.noReply")}
        </p>
      </li>
    );
  }
  if (entry.kind === "question") {
    return (
      <li className={styles.message}>
        <span className={styles.avatar}>
          <UserIcon size={15} />
        </span>
        <div className={styles.messageContent}>
          <div className={styles.messageHead}>
            <span className={styles.sender}>{t("storefrontChats.customer")}</span>
            <time className={styles.when} dateTime={entry.at}>
              {formatDate(entry.at, locale, DATE_TIME)}
            </time>
          </div>
          {entry.action ? <p className={styles.note}>{t("storefrontChats.action", { action: actionLabel(entry.action, t) })}</p> : null}
          {entry.page.product ? <p className={styles.note}>{t("storefrontChats.askedOn", { product: entry.page.product.title ?? entry.page.product.handle })}</p> : null}
          <Text text={entry.text} />
          {entry.turn?.escalated ? <p className={styles.escalated}>{t("storefrontChats.escalatedTurn")}</p> : null}
        </div>
      </li>
    );
  }
  return (
    <li className={`${styles.message} ${styles.reply}`}>
      <span className={`${styles.avatar} ${styles.avatarAdvisor}`}>
        <SparkleIcon size={15} />
      </span>
      <div className={`${styles.messageContent} ${styles.replyCard}`}>
        <div className={styles.messageHead}>
          <span className={styles.sender}>{t("storefrontChats.advisor")}</span>
          <span className={styles.when}>
            {entry.feedback ? <span title={t(`storefrontChats.feedback.${entry.feedback}`)}>{entry.feedback === "up" ? "👍" : "👎"} </span> : null}
            <time dateTime={entry.at}>{formatDate(entry.at, locale, DATE_TIME)}</time>
          </span>
        </div>
        <Text text={entry.text} />
        {entry.products.length ? (
          <>
            <p className={styles.label}>{t("storefrontChats.productsShown")}</p>
            <ProductList products={entry.products} productHref={productHref} />
          </>
        ) : null}
        {entry.followUp ? (
          <div className={styles.followUp}>
            <p className={styles.label}>{t("storefrontChats.followUp")}</p>
            {entry.followUp.text ? <Text text={entry.followUp.text} /> : null}
            {entry.followUp.products.length ? <ProductList products={entry.followUp.products} productHref={productHref} /> : null}
          </div>
        ) : null}
        {entry.cartAdd ? <p className={styles.note}>{t("storefrontChats.cartAdd", { n: entry.cartAdd })}</p> : null}
        {entry.orderLookups ? <p className={styles.note}>{t("storefrontChats.orderLookups", { n: entry.orderLookups })}</p> : null}
      </div>
    </li>
  );
}

function ActivityTable({ turns, t, locale }: { turns: ConversationDetail["turns"]; t: Translate; locale: Locale }) {
  const seconds = (ms: number | null) => (ms === null ? "—" : `${formatNumber(ms / 1000, locale, { maximumFractionDigits: 1 })} s`);
  const notes = (turn: ConversationTurn) =>
    [
      turn.escalated ? t("storefrontChats.escalatedTurn") : null,
      turn.unanswered ? t("storefrontChats.unanswered") : null,
      turn.feedback ? t(`storefrontChats.feedback.${turn.feedback}`) : null,
      ...turn.fallbacks.map((f) => t(`storefrontAgent.fallback.${f}`)),
      turn.backfilled ? t("storefrontChats.backfilled") : null,
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{t("storefrontChats.col.time")}</th>
            <th>{t("storefrontChats.col.question")}</th>
            <th>{t("storefrontChats.col.intent")}</th>
            <th>{t("storefrontChats.col.route")}</th>
            <th>{t("storefrontChats.col.status")}</th>
            <th className={styles.num}>{t("storefrontChats.col.latency")}</th>
            <th className={styles.num}>{t("storefrontChats.col.model")}</th>
            <th className={styles.num}>{t("storefrontChats.col.tools")}</th>
            <th className={styles.num}>{t("storefrontChats.col.tokens")}</th>
            <th>{t("storefrontChats.col.notes")}</th>
          </tr>
        </thead>
        <tbody>
          {turns.map(({ questionId, at, text, action, turn }) => (
            <tr key={questionId}>
              <td className={styles.nowrap}>{formatDate(at, locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</td>
              <td className={styles.questionCell} title={text}>
                {action ? `[${actionLabel(action, t)}] ` : ""}
                {text}
              </td>
              {turn ? (
                <>
                  <td>{turn.intent ? t(`storefrontAgent.intent.${turn.intent}`) : "—"}</td>
                  <td>
                    {turn.route ? t(`storefrontAgent.route.${turn.route}`) : "—"}
                    {turn.model ? <span className={styles.subtle}> · {turn.model}</span> : null}
                  </td>
                  <td className={turn.status === "failed" ? styles.failedText : undefined}>
                    {t(`storefrontChats.status.${turn.status}`)}
                    {turn.errorCode ? ` · ${t(`storefrontAgent.error.${turn.errorCode}`)}` : ""}
                  </td>
                  <td className={styles.num}>{seconds(turn.latencyMs)}</td>
                  <td className={styles.num}>
                    {turn.modelCalls}
                    {turn.modelMs !== null ? <span className={styles.subtle}> · {seconds(turn.modelMs)}</span> : null}
                  </td>
                  <td className={styles.num}>
                    {turn.toolCalls}
                    {turn.toolFailures ? <span className={styles.failedText}> · {t("storefrontChats.toolFailures", { n: turn.toolFailures })}</span> : null}
                  </td>
                  <td className={styles.num}>
                    {formatNumber(turn.inputTokens, locale)} / {formatNumber(turn.outputTokens, locale)}
                  </td>
                  <td>{notes(turn)}</td>
                </>
              ) : (
                <td colSpan={8} className={styles.subtle}>
                  {t("storefrontChats.noTurn")}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
