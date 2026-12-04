"use client";

import { useState } from "react";
import type { CohortRow } from "@/lib/customer-insights-types";
import { useFormat, useT } from "@/lib/i18n/client";
import { Caption, Card, EmptyState } from "./InsightsKit";
import styles from "./CohortHeatmap.module.css";

/**
 * Cumulative second-purchase rate by first-purchase month, at 30 / 60 / 90 /
 * 180 days. One hue, light to dark, scaled to the highest complete cell.
 *
 * A cell whose customers have not all had the window yet is HATCHED with no
 * number (its rate so far is in the hover line, flagged « still filling »); a
 * cell none of them has reached is empty. Neither is drawn as a finished rate.
 */
export function CohortHeatmap({ rows, windows }: { rows: CohortRow[]; windows: number[] }) {
  const t = useT();
  const { integer, percent } = useFormat();
  const [active, setActive] = useState<{ row: number; col: number } | null>(null);
  const shown = rows.filter((r) => r.customers > 0);
  const max = Math.max(0.0001, ...shown.flatMap((r) => r.cells.filter((c) => c.state === "complete").map((c) => c.rate ?? 0)));

  if (shown.length === 0) return <Card title={t("insights.cx.retention.title")}><EmptyState>{t("insights.cx.retention.none")}</EmptyState></Card>;

  const detail = (() => {
    if (!active) return t("insights.cx.retention.hint");
    const row = shown[active.row];
    const cell = row.cells[active.col];
    if (cell.state === "pending") return t("insights.cx.retention.detailPending", { cohort: row.title, days: cell.days });
    return t(cell.state === "complete" ? "insights.cx.retention.detail" : "insights.cx.retention.detailPartial", {
      cohort: row.title,
      days: cell.days,
      rate: percent(cell.rate ?? 0, 1),
      repeaters: integer(cell.repeaters),
      eligible: integer(cell.eligible),
      customers: integer(row.customers),
    });
  })();

  return (
    <Card title={t("insights.cx.retention.title")} aside={<span>{t("insights.cx.retention.aside")}</span>}>
      <div className={styles.wrap} onPointerLeave={() => setActive(null)}>
        <table className={styles.table}>
          <caption className={styles.srOnly}>{t("insights.cx.retention.caption")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("insights.cx.retention.cohort")}</th>
              <th scope="col" className={styles.num}>{t("insights.cx.retention.customers")}</th>
              {windows.map((d) => (
                <th key={d} scope="col" className={styles.num}>
                  {t("insights.cx.retention.day", { days: d })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, r) => (
              <tr key={row.key}>
                <th scope="row" title={row.title}>{row.label}</th>
                <td className={styles.num}>{integer(row.customers)}</td>
                {row.cells.map((cell, c) => {
                  const strength = cell.rate === null ? 0 : Math.min(1, cell.rate / max);
                  const ink = strength > 0.55 ? styles.inkLight : "";
                  const style =
                    cell.state !== "complete"
                      ? undefined
                      : { background: `color-mix(in srgb, var(--chart-1) ${Math.round(8 + strength * 82)}%, var(--surface))` };
                  return (
                    <td
                      key={cell.days}
                      className={`${styles.cell} ${styles[cell.state]} ${ink} ${active?.row === r && active.col === c ? styles.active : ""}`}
                      style={style}
                      tabIndex={0}
                      onPointerEnter={() => setActive({ row: r, col: c })}
                      onFocus={() => setActive({ row: r, col: c })}
                      onBlur={() => setActive(null)}
                    >
                      {cell.state === "complete" && cell.rate !== null ? (
                        percent(cell.rate, 1, 0)
                      ) : (
                        <span aria-label={t(cell.state === "partial" ? "insights.cx.retention.partialKey" : "insights.cx.retention.pending")}>{cell.state === "partial" ? "…" : "·"}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.detail} role="status">{detail}</p>
      <div className={styles.legend} aria-hidden="true">
        <span className={styles.scale} />
        <span>{t("insights.cx.retention.scale", { max: percent(max, 1, 0) })}</span>
        <span className={`${styles.key} ${styles.partial}`} />
        <span>{t("insights.cx.retention.partialKey")}</span>
        <span className={`${styles.key} ${styles.pending}`} />
        <span>{t("insights.cx.retention.pendingKey")}</span>
      </div>
      <Caption>{t("insights.cx.retention.note")}</Caption>
    </Card>
  );
}
