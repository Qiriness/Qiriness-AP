"use client";

import { useState } from "react";
import type { ProductLoyalty } from "@/lib/customer-insights-types";
import { useFormat, useT } from "@/lib/i18n/client";
import { Caption, Card, EmptyState } from "./InsightsKit";
import styles from "./ProductLoyaltyChart.module.css";

/** Rows shown before « Show all ». */
const FOLDED = 8;

/**
 * Which first-purchased products bring customers back: for every product in a
 * first order, the share of those customers who ordered again within the
 * window, ranked. Each bar carries its cohort size, products bought first by
 * too few customers are not ranked, and the dashed line is every first-time
 * buyer's rate — a bar right of it beats the shop's average.
 */
export function ProductLoyaltyChart({ data }: { data: ProductLoyalty }) {
  const t = useT();
  const { integer, percent, locale } = useFormat();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const rows = open ? data.rows : data.rows.slice(0, FOLDED);
  const max = Math.max(0.0001, data.baseline ?? 0, ...data.rows.map((r) => r.rate));
  const scale = (v: number) => `${((v / max) * 100).toFixed(1)}%`;
  const activeRow = data.rows.find((r) => r.productId === active) ?? null;
  const month = (key: string) =>
    new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", { month: "short", year: "numeric" }).format(new Date(`${key.slice(0, 10)}T00:00:00Z`));

  return (
    <Card title={t("insights.cx.products.title", { days: data.days })}>
      {data.rows.length === 0 ? (
        <EmptyState>{t("insights.cx.products.none", { n: data.minCohort })}</EmptyState>
      ) : (
        <>
          <ol className={styles.rows} aria-label={t("insights.cx.products.aria")} onPointerLeave={() => setActive(null)}>
            {rows.map((r, i) => (
              <li
                key={r.productId}
                className={`${styles.row} ${active === r.productId ? styles.active : ""}`}
                tabIndex={0}
                onPointerEnter={() => setActive(r.productId)}
                onFocus={() => setActive(r.productId)}
                onBlur={() => setActive(null)}
              >
                <span className={styles.rank}>{i + 1}</span>
                <span className={styles.title} title={r.title}>
                  {r.title}
                  <span className={styles.n}>{t("insights.cx.products.cohort", { n: integer(r.cohort) })}</span>
                </span>
                <span className={styles.track}>
                  <span className={`${styles.fill} ${data.baseline !== null && r.rate >= data.baseline ? styles.above : ""}`} style={{ width: scale(r.rate) }} />
                  {data.baseline !== null ? <span className={styles.baseline} style={{ left: scale(data.baseline) }} aria-hidden="true" /> : null}
                </span>
                <span className={styles.value}>{percent(r.rate, 1)}</span>
              </li>
            ))}
          </ol>
          {data.rows.length > FOLDED ? (
            <button type="button" className={styles.more} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
              {open ? t("insights.cx.products.less") : t("insights.cx.products.more", { n: data.rows.length })}
            </button>
          ) : null}
          <p className={styles.detail} role="status">
            {activeRow
              ? t("insights.cx.products.detail", {
                  repeaters: integer(activeRow.repeaters),
                  cohort: integer(activeRow.cohort),
                  days: data.days,
                  same: integer(activeRow.sameProduct),
                })
              : data.baseline !== null
                ? t("insights.cx.products.baseline", { rate: percent(data.baseline, 1), n: integer(data.baselineCohort) })
                : t("insights.cx.products.hint")}
          </p>
          <Caption>
            {t("insights.cx.products.caption", { from: month(data.window.from), to: month(new Date(Date.parse(`${data.window.to.slice(0, 10)}T00:00:00Z`) - 86_400_000).toISOString()), n: data.minCohort, days: data.days })}
          </Caption>
        </>
      )}
    </Card>
  );
}
