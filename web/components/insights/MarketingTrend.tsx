"use client";

import { useState } from "react";
import type { MarketingSeriesId } from "@/lib/marketing-types";
import type { SeriesPoint, ValueUnit } from "@/lib/types";
import { useT } from "@/lib/i18n/client";
import { Segmented } from "./Segmented";
import { TimeSeriesChart } from "./TimeSeriesChart";
import styles from "./OverviewView.module.css";

const METRICS: MarketingSeriesId[] = ["mer", "newCustomerMer", "ncac", "netSales", "spend", "newCustomers"];

/**
 * The KPI row's figures over the range, one at a time, at the range's grain
 * (days, weeks or months). A bucket with no spend has no ratio and draws a
 * gap, never zero or infinity; a bucket the ad sync never reached is hatched.
 */
export function MarketingTrend({ series, currency }: { series: Record<MarketingSeriesId, SeriesPoint[]>; currency: string | null }) {
  const t = useT();
  const [metric, setMetric] = useState<MarketingSeriesId>("mer");
  const money: ValueUnit = currency === "USD" ? "usd" : currency === "EUR" || currency === null ? "euro" : "count";
  const unit: ValueUnit =
    metric === "mer" || metric === "newCustomerMer" ? "multiple" : metric === "newCustomers" ? "count" : money;
  return (
    <>
      <div className={styles.trendTabs}>
        <Segmented
          options={METRICS.map((id) => ({ id, label: t(`insights.mkt.trend.${id}`) }))}
          value={metric}
          onChange={setMetric}
          label={t("insights.mkt.trend.metric")}
        />
      </div>
      <TimeSeriesChart points={series[metric]} unit={unit} ariaLabel={t(`insights.mkt.trend.${metric}`)} missingLabel="insights.mkt.trend.notSynced" />
    </>
  );
}
