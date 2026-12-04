"use client";

import { useState } from "react";
import type { CustomerTrendPoint } from "@/lib/customer-insights-types";
import { useFormat, useT } from "@/lib/i18n/client";
import { ColumnChart } from "./ColumnChart";
import { Card } from "./InsightsKit";
import { Segmented } from "./Segmented";

type Measure = "customers" | "revenue";

/**
 * New against returning customers per month, stacked: how much of each month
 * is people buying for the first time. Customers or their net revenue.
 * At least twelve months, whatever the range, so a season reads.
 */
export function CustomerEvolution({ points }: { points: CustomerTrendPoint[] }) {
  const t = useT();
  const { percent } = useFormat();
  const [measure, setMeasure] = useState<Measure>("customers");
  const revenue = measure === "revenue";

  return (
    <Card
      title={t("insights.cx.evolution.title")}
      aside={
        <Segmented<Measure>
          label={t("insights.cx.evolution.measure")}
          value={measure}
          onChange={setMeasure}
          options={[
            { id: "customers", label: t("insights.cx.measure.customers") },
            { id: "revenue", label: t("insights.cx.measure.revenue") },
          ]}
        />
      }
    >
      <ColumnChart
        unit={revenue ? "euro" : "count"}
        ariaLabel={t("insights.cx.evolution.aria")}
        height={230}
        series={[
          { label: t("insights.cx.new"), color: "var(--chart-1)" },
          { label: t("insights.cx.returning"), color: "var(--chart-3)" },
        ]}
        data={points.map((p) => {
          const a = revenue ? p.newRevenue : p.newCustomers;
          const b = revenue ? p.returningRevenue : p.returningCustomers;
          return {
            key: p.key,
            label: p.label,
            title: p.title,
            state: p.state,
            segments: [a, b],
            note: a + b > 0 ? t("insights.cx.evolution.note", { pct: percent(b, a + b, 0) }) : undefined,
          };
        })}
      />
    </Card>
  );
}
