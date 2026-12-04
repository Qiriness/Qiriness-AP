import type { CohortFigure, CustomerInsights, Window } from "@/lib/customer-insights-types";
import { getFormat, getT } from "@/lib/i18n/server";
import { DeltaChip, Grid, KpiCard } from "./InsightsKit";
import { Sparkline } from "./Sparkline";

/**
 * Six tiles: who bought in the range, and whether customers come back.
 *
 * The first four read the range (and the previous one). The last two read a
 * LAGGED cohort — customers who first bought in the same span 90 or 365 days
 * earlier — so the rate is final rather than still filling; the tile names
 * that cohort. Sparklines are the last twelve months (or cohort months).
 * Server-rendered.
 */
export function CustomerOverview({ data, compareLabel }: { data: CustomerInsights; compareLabel: string }) {
  const t = getT();
  const { integer, euros, percent, locale } = getFormat();
  const { current, previous, repeat, ltv } = data.overview;
  const trend = data.trend.filter((p) => p.state !== "missing").slice(-12);
  const share = (n: number, d: number) => (d > 0 ? n / d : null);
  const returningShare = share(current.returningCustomers, current.customers);
  const returningShareBefore = previous ? share(previous.returningCustomers, previous.customers) : null;
  const revenue = current.newRevenue + current.returningRevenue;
  const day = (key: string) =>
    new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${key.slice(0, 10)}T00:00:00Z`));
  const cohortLabel = (w: Window | null) => (w ? t("insights.cx.kpi.cohort", { from: day(w.from), to: day(w.to) }) : t("insights.cx.kpi.noCohort"));
  const pts = (v: number | null) => (v === null ? null : v * 100);
  const sparkTitle = t("insights.cx.kpi.sparkMonths");

  const cohortTile = (
    label: string,
    figure: { current: CohortFigure; previous: CohortFigure | null },
    format: (v: number) => string,
    spark: number[],
    rate: boolean
  ) => (
    <KpiCard
      label={label}
      value={figure.current.value === null ? "—" : format(figure.current.value)}
      spark={<Sparkline values={spark} title={t("insights.cx.kpi.sparkCohorts")} />}
      delta={
        <DeltaChip
          current={rate ? pts(figure.current.value) : figure.current.value}
          previous={rate ? pts(figure.previous?.value ?? null) : figure.previous?.value}
          polarity="up"
          points={rate}
          compareLabel={compareLabel}
        />
      }
      sub={[{ label: cohortLabel(figure.current.window), value: t("insights.cx.kpi.customersN", { n: integer(figure.current.customers) }) }]}
    />
  );

  return (
    <Grid min={13} pin="cx-overview" label={t("insights.cx.overview")}>
      <KpiCard
        label={t("insights.cx.kpi.customers")}
        value={integer(current.customers)}
        spark={<Sparkline values={trend.map((p) => p.newCustomers + p.returningCustomers)} title={sparkTitle} />}
        delta={<DeltaChip current={current.customers} previous={previous?.customers} polarity="up" compareLabel={compareLabel} />}
        sub={[{ label: t("insights.cx.kpi.revenue"), value: euros(revenue) }]}
      />
      <KpiCard
        label={t("insights.cx.kpi.new")}
        value={integer(current.newCustomers)}
        spark={<Sparkline values={trend.map((p) => p.newCustomers)} title={sparkTitle} />}
        delta={<DeltaChip current={current.newCustomers} previous={previous?.newCustomers} polarity="up" compareLabel={compareLabel} />}
        sub={[{ label: t("insights.cx.kpi.theirRevenue"), value: euros(current.newRevenue) }]}
      />
      <KpiCard
        label={t("insights.cx.kpi.returning")}
        value={integer(current.returningCustomers)}
        spark={<Sparkline values={trend.map((p) => p.returningCustomers)} title={sparkTitle} />}
        delta={<DeltaChip current={current.returningCustomers} previous={previous?.returningCustomers} polarity="up" compareLabel={compareLabel} />}
        sub={[{ label: t("insights.cx.kpi.theirRevenue"), value: euros(current.returningRevenue) }]}
      />
      <KpiCard
        label={t("insights.cx.kpi.returningShare")}
        value={returningShare === null ? "—" : percent(returningShare, 1)}
        spark={
          <Sparkline
            values={trend.filter((p) => p.newCustomers + p.returningCustomers > 0).map((p) => p.returningCustomers / (p.newCustomers + p.returningCustomers))}
            title={sparkTitle}
          />
        }
        delta={<DeltaChip current={pts(returningShare)} previous={pts(returningShareBefore)} polarity="up" points compareLabel={compareLabel} />}
        sub={[{ label: t("insights.cx.kpi.revenueShare"), value: revenue > 0 ? percent(current.returningRevenue, revenue) : "—" }]}
      />
      {cohortTile(t("insights.cx.kpi.repeat", { days: data.repeatDays }), repeat, (v) => percent(v, 1), data.repeatSpark, true)}
      {cohortTile(t("insights.cx.kpi.ltv"), ltv, (v) => euros(v), data.ltvSpark, false)}
    </Grid>
  );
}
