"use client";

import { useState } from "react";
import type { CustomerSource, CustomerSources as SourcesData, SourceRow } from "@/lib/customer-insights-types";
import type { AttributionModel } from "@/lib/marketing-types";
import { useFormat, useT } from "@/lib/i18n/client";
import { Caption, Card, EmptyState } from "./InsightsKit";
import { useInsightsFrame } from "./InsightsFrame";
import { GroupSelect, Segmented } from "./Segmented";
import styles from "./CustomerSources.module.css";

type View = "count" | "revenue" | "quality";

const MODELS: AttributionModel[] = ["lndc", "last", "first", "linear"];

/** Fewer acquired customers than this and a channel's quality is drawn faded and flagged. */
const SMALL_SAMPLE = 30;

/**
 * Where customers come from, by Shopify's attribution, one bar per channel:
 * the NEW part is where customers were acquired, the RETURNING part the channel
 * that brought their later orders. « Quality » compares acquisition channels by
 * what their customers did next: 90-day repeat rate and first-year value.
 * Unattributed orders (no visit Shopify could tie them to) are hatched and
 * listed last, never folded into Direct.
 */
export function CustomerSources({ data }: { data: SourcesData }) {
  const t = useT();
  const { integer, euros, percent, locale } = useFormat();
  const { navigate } = useInsightsFrame();
  const [view, setView] = useState<View>("count");
  const [active, setActive] = useState<CustomerSource | null>(null);
  const revenue = view === "revenue";
  const day = (key: string) =>
    new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", { month: "short", year: "numeric" }).format(new Date(`${key.slice(0, 10)}T00:00:00Z`));

  const newOf = (r: SourceRow) => (revenue ? r.newRevenue : r.newCount);
  const retOf = (r: SourceRow) => (revenue ? r.returningRevenue : r.returningCount);
  const fmt = (v: number) => (revenue ? euros(v) : integer(v));
  const rows = data.rows
    .filter((r) => newOf(r) + retOf(r) > 0)
    .sort((a, b) => Number(a.source === "unattributed") - Number(b.source === "unattributed") || newOf(b) + retOf(b) - (newOf(a) + retOf(a)));
  const max = Math.max(1, ...rows.map((r) => newOf(r) + retOf(r)));
  const total = rows.reduce((s, r) => s + newOf(r) + retOf(r), 0);
  const activeRow = rows.find((r) => r.source === active) ?? null;

  const quality = data.quality ?? [];
  const maxRate = Math.max(0.0001, ...quality.map((q) => q.repeatRate ?? 0));
  const maxLtv = Math.max(1, ...quality.map((q) => q.ltv ?? 0));

  return (
    <Card
      title={t("insights.cx.sources.title")}
      aside={
        <div className={styles.controls}>
          <GroupSelect
            label={t("insights.mkt.model.label")}
            value={data.model}
            onChange={(m) => navigate({ attr: m === "lndc" ? null : m })}
            groups={MODELS.map((m) => ({ key: m, label: t(`insights.mkt.model.${m}`) }))}
          />
          <Segmented<View>
            label={t("insights.cx.sources.view")}
            value={view}
            onChange={setView}
            options={[
              { id: "count", label: t("insights.cx.measure.orders") },
              { id: "revenue", label: t("insights.cx.measure.revenue") },
              { id: "quality", label: t("insights.cx.sources.quality") },
            ]}
          />
        </div>
      }
    >
      {view !== "quality" ? (
        rows.length === 0 ? (
          <EmptyState>{t("insights.cx.sources.none")}</EmptyState>
        ) : (
          <>
            <ul className={styles.legend}>
              <li>
                <span className={styles.swatch} style={{ background: "var(--chart-1)" }} aria-hidden="true" />
                {t(revenue ? "insights.cx.sources.newRevenue" : "insights.cx.sources.newCount")}
              </li>
              <li>
                <span className={styles.swatch} style={{ background: "var(--chart-3)" }} aria-hidden="true" />
                {t(revenue ? "insights.cx.sources.returningRevenue" : "insights.cx.sources.returningCount")}
              </li>
            </ul>
            <ul className={styles.rows} aria-label={t("insights.cx.sources.aria")} onPointerLeave={() => setActive(null)}>
              {rows.map((r) => {
                const a = newOf(r);
                const b = retOf(r);
                const hatched = r.source === "unattributed";
                return (
                  <li
                    key={r.source}
                    className={`${styles.row} ${active === r.source ? styles.rowActive : ""}`}
                    tabIndex={0}
                    onPointerEnter={() => setActive(r.source)}
                    onFocus={() => setActive(r.source)}
                    onBlur={() => setActive(null)}
                  >
                    <span className={`${styles.label} ${hatched ? styles.muted : ""}`}>{t(`insights.cx.source.${r.source}`)}</span>
                    <span className={styles.track}>
                      {a > 0 ? (
                        <span
                          className={`${styles.seg} ${hatched ? styles.hatch : ""}`}
                          style={{ width: `${((a / max) * 100).toFixed(2)}%`, background: hatched ? undefined : "var(--chart-1)" }}
                        />
                      ) : null}
                      {b > 0 ? (
                        <span
                          className={`${styles.seg} ${hatched ? styles.hatchAlt : ""}`}
                          style={{ width: `${((b / max) * 100).toFixed(2)}%`, background: hatched ? undefined : "var(--chart-3)" }}
                        />
                      ) : null}
                    </span>
                    <span className={styles.value}>
                      {fmt(a + b)}
                      <span className={styles.share}>{percent(a + b, total, 0)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className={styles.detail} role="status">
              {activeRow
                ? t("insights.cx.sources.detail", {
                    source: t(`insights.cx.source.${activeRow.source}`),
                    newValue: fmt(newOf(activeRow)),
                    returningValue: fmt(retOf(activeRow)),
                    newShare: percent(newOf(activeRow), newOf(activeRow) + retOf(activeRow), 0),
                  })
                : t("insights.cx.sources.hint")}
            </p>
            <Caption>{t("insights.cx.sources.caption")}</Caption>
          </>
        )
      ) : data.quality === null ? (
        <EmptyState>{t(data.qualityReason ?? "insights.cx.sources.qualityFailed")}</EmptyState>
      ) : quality.length === 0 ? (
        <EmptyState>{t("insights.cx.sources.qualityNone")}</EmptyState>
      ) : (
        <>
          <div className={styles.qHead} aria-hidden="true">
            <span />
            <span>{t("insights.cx.sources.qRepeat")}</span>
            <span>{t("insights.cx.sources.qLtv")}</span>
          </div>
          <ul className={styles.qRows} aria-label={t("insights.cx.sources.qualityAria")}>
            {quality
              .slice()
              .sort((a, b) => b.customers - a.customers)
              .map((q) => {
                const small = q.customers < SMALL_SAMPLE;
                return (
                  <li
                    key={q.source}
                    className={`${styles.qRow} ${small ? styles.small : ""}`}
                    title={t("insights.cx.sources.qTitle", { repeatN: integer(q.customers), ltvN: integer(q.ltvCustomers) })}
                  >
                    <span className={styles.label}>
                      {t(`insights.cx.source.${q.source}`)}
                      <span className={styles.n}>
                        n = {integer(q.customers)}
                        {small ? ` · ${t("insights.cx.sources.smallSample")}` : ""}
                      </span>
                    </span>
                    <span className={styles.qCell}>
                      <span className={styles.qTrack}>
                        <span className={`${styles.qFill} ${q.source === "unattributed" ? styles.hatch : ""}`} style={{ width: `${(((q.repeatRate ?? 0) / maxRate) * 100).toFixed(1)}%` }} />
                      </span>
                      <span className={styles.qValue}>{q.repeatRate === null ? "—" : percent(q.repeatRate, 1)}</span>
                    </span>
                    <span className={styles.qCell}>
                      <span className={styles.qTrack}>
                        <span className={`${styles.qFill} ${q.source === "unattributed" ? styles.hatch : ""}`} style={{ width: `${(((q.ltv ?? 0) / maxLtv) * 100).toFixed(1)}%` }} />
                      </span>
                      <span className={styles.qValue}>{q.ltv === null ? "—" : euros(q.ltv)}</span>
                    </span>
                  </li>
                );
              })}
          </ul>
          <Caption>
            {t("insights.cx.sources.qCaption", {
              repeatFrom: day(data.repeatWindow.from),
              repeatTo: day(data.repeatWindow.to),
              ltvFrom: day(data.ltvWindow.from),
              ltvTo: day(data.ltvWindow.to),
            })}
            {data.truncated ? ` ${t("insights.cx.sources.truncated")}` : ""}
          </Caption>
        </>
      )}
    </Card>
  );
}
