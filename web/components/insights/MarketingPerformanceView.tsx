import { Suspense } from "react";
import type {
  ExecutiveFigures,
  ExecutiveKey,
  Figure,
  MarketingKpiData,
  MarketingPerformanceData,
  MarketingPerformancePanel,
  ProviderComparison,
} from "@/lib/marketing-types";
import type { Compared, Grain, LivePart } from "@/lib/types";
import { getFormat, getT } from "@/lib/i18n/server";
import { Await, BlockedCard, Card, DeltaChip, Grid, KpiCard, LoadingCard, LoadingNote, type Polarity } from "./InsightsKit";
import { ChannelAttributionTable } from "./ChannelAttributionTable";
import { KlaviyoSectionView } from "./KlaviyoSectionView";
import { CompareBars, InfoTip } from "./MarketingKit";
import { MarketingTrend } from "./MarketingTrend";
import { NewsletterRows } from "./NewsletterRows";
import { PaidHighlights } from "./PaidHighlights";
import { TimeSeriesChart } from "./TimeSeriesChart";
import t from "./tables.module.css";
import styles from "./MarketingPerformanceView.module.css";

type Kind = "money" | "ratio" | "count";
type Def = { key: ExecutiveKey; kind: Kind; polarity: Polarity };

/** The KPIs the row leads with: the ones a budget decision turns on. */
const PRIMARY: Def[] = [
  { key: "adSpend", kind: "money", polarity: "neutral" },
  { key: "websiteNet", kind: "money", polarity: "up" },
  { key: "mer", kind: "ratio", polarity: "up" },
  { key: "newCustomerMer", kind: "ratio", polarity: "up" },
  { key: "newCustomers", kind: "count", polarity: "up" },
  { key: "cac", kind: "money", polarity: "down" },
  { key: "ltvCac", kind: "ratio", polarity: "up" },
  { key: "shopifyRoas", kind: "ratio", polarity: "up" },
];

/** Behind « More figures »: the rest of the definitions, and what is not built yet. */
const SECONDARY: Def[] = [
  { key: "revenueAfterAds", kind: "money", polarity: "up" },
  { key: "ltv12", kind: "money", polarity: "up" },
  { key: "providerRoas", kind: "ratio", polarity: "up" },
  { key: "providerRevenue", kind: "money", polarity: "neutral" },
  { key: "shopifyPaidNet", kind: "money", polarity: "up" },
  { key: "cpa", kind: "money", polarity: "down" },
  { key: "marketingCosts", kind: "money", polarity: "neutral" },
  { key: "emer", kind: "ratio", polarity: "up" },
  { key: "newCustomerNet", kind: "money", polarity: "up" },
  { key: "returningNet", kind: "money", polarity: "up" },
  { key: "contribution", kind: "money", polarity: "up" },
  { key: "ltgpCac", kind: "ratio", polarity: "up" },
];

/**
 * The figures that need Shopify's attribution (ShopifyQL): they stream in
 * with the tables. Every other figure comes from our orders and the ad sync
 * (marketing-kpi-service.ts) and lands first.
 */
const ATTRIBUTED = new Set<ExecutiveKey>(["shopifyRoas", "shopifyPaidNet", "cpa"]);

/**
 * Marketing Performance: the KPI row, its trend and LTV:CAC by acquisition
 * month (orders + ad sync, fast), then what each provider claims against
 * Shopify (ShopifyQL, slower), then Klaviyo and the newsletter.
 */
export function MarketingPerformanceView({ panel, compareLabel, grain }: { panel: MarketingPerformancePanel; compareLabel: string; grain: Grain }) {
  const tr = getT();
  return (
    <>
      <Suspense fallback={<LoadingKpis />}>
        <Await promise={panel.kpis}>{(part) => <KpiBody part={part} performance={panel.performance} compareLabel={compareLabel} />}</Await>
      </Suspense>

      <Suspense
        fallback={
          <Grid min={30}>
            <Card title={tr("insights.mkt.attr.title")} span={3}>
              <LoadingNote />
            </Card>
          </Grid>
        }
      >
        <Await promise={panel.performance}>{(part) => <PerformanceBody part={part} />}</Await>
      </Suspense>

      <Grid min={30} pin="klaviyo" label={tr("insights.mkt.klaviyo.title")}>
        <Card title={tr("insights.mkt.klaviyo.title")} span={3} aside={<span>{tr("insights.mkt.klaviyo.aside")}</span>}>
          <Suspense fallback={<KlaviyoSectionView klaviyo={panel.klaviyo} email={null} />}>
            <Await promise={panel.performance}>{(part) => <KlaviyoSectionView klaviyo={panel.klaviyo} email={part.value?.email ?? null} />}</Await>
          </Suspense>
        </Card>
      </Grid>

      <NewsletterRows newsletter={panel.newsletter} grain={grain} compareLabel={compareLabel} />
    </>
  );
}

function LoadingKpis() {
  const tr = getT();
  return (
    <Grid columns={8}>
      {PRIMARY.map((k) => (
        <LoadingCard key={k.key} label={tr(`insights.mkt.kpi.${k.key}.label`)} />
      ))}
    </Grid>
  );
}

function KpiBody({
  part,
  performance,
  compareLabel,
}: {
  part: LivePart<MarketingKpiData | null>;
  performance: Promise<LivePart<MarketingPerformanceData | null>>;
  compareLabel: string;
}) {
  const tr = getT();
  if (part.blockedReason || !part.value) {
    return (
      <Grid min={20}>
        <BlockedCard label={tr("insights.mkt.title")} reason={part.blockedReason ?? "insights.mkt.state.unreadable"} />
      </Grid>
    );
  }
  const data = part.value;
  const card = (def: Def) =>
    ATTRIBUTED.has(def.key) ? (
      <Suspense key={def.key} fallback={<LoadingCard label={tr(`insights.mkt.kpi.${def.key}.label`)} />}>
        <Await promise={performance}>
          {(p) =>
            p.value ? (
              <FigureCard def={def} figures={p.value.kpis} compareLabel={compareLabel} />
            ) : (
              <BlockedCard label={tr(`insights.mkt.kpi.${def.key}.label`)} reason={p.blockedReason ?? "insights.mkt.state.unreadable"} />
            )
          }
        </Await>
      </Suspense>
    ) : (
      <FigureCard key={def.key} def={def} figures={data.kpis} compareLabel={compareLabel} />
    );
  return (
    <>
      <Grid columns={8} pin="marketing-kpis" label={tr("insights.mkt.kpisRow")}>
        {PRIMARY.map(card)}
      </Grid>
      <details className={styles.more}>
        <summary>{tr("insights.mkt.moreFigures")}</summary>
        <Grid min={14}>{SECONDARY.map(card)}</Grid>
      </details>

      <Grid min={30} pin="marketing-trend" label={tr("insights.mkt.trend.title")}>
        <Card title={tr("insights.mkt.trend.title")} span={3} aside={<span>{tr("insights.mkt.trend.aside")}</span>}>
          {data.series ? (
            <>
              <MarketingTrend series={data.series} currency={data.currency} />
              {data.ratioFloor > 0 ? <p className={styles.note}>{tr("insights.mkt.trend.floor", { amount: getFormat().euros(data.ratioFloor) })}</p> : null}
            </>
          ) : (
            <p className={t.muted}>{tr(data.seriesBlockedReason ?? "insights.mkt.state.unreadable")}</p>
          )}
        </Card>
      </Grid>

      <Grid min={30} pin="ltv-cac" label={tr("insights.mkt.cohorts.title")}>
        <Card
          title={
            <>
              {tr("insights.mkt.cohorts.title")}
              <InfoTip text={tr("insights.mkt.cohorts.tip")} label={tr("insights.mkt.cohorts.title")} />
            </>
          }
          span={3}
          aside={<span>{tr("insights.mkt.cohorts.aside")}</span>}
        >
          <LtvCacCohorts data={data} />
        </Card>
      </Grid>
    </>
  );
}

/** LTV:CAC per acquisition month: the chart, the benchmark it projects with, and the rows behind it. */
function LtvCacCohorts({ data }: { data: MarketingKpiData }) {
  const tr = getT();
  const { euros, integer, decimal } = getFormat();
  if (data.cohortsBlockedReason) return <p className={t.muted}>{tr(data.cohortsBlockedReason)}</p>;
  if (!data.cohorts.length) return <p className={t.muted}>{tr("insights.mkt.cohorts.empty")}</p>;
  const money = (v: number | null) => (v === null ? "—" : euros(v));
  const b = data.benchmark;
  return (
    <>
      <TimeSeriesChart
        points={data.cohortPoints}
        unit="multiple"
        ariaLabel={tr("insights.mkt.cohorts.title")}
        threshold={{ value: 3, label: tr("insights.mkt.cohorts.threshold") }}
        height={220}
      />
      <p className={styles.note}>
        {b
          ? tr("insights.mkt.cohorts.benchmark", { ltv: euros(b.ltv), customers: integer(b.customers), cohorts: integer(b.cohorts) })
          : tr("insights.mkt.cohorts.noBenchmark")}
      </p>
      <div className={t.wrap}>
        <table className={t.table}>
          <thead>
            <tr>
              <th scope="col">{tr("insights.mkt.cohorts.month")}</th>
              <th scope="col" className={t.n}>{tr("insights.mkt.cohorts.customers")}</th>
              <th scope="col" className={t.n}>{tr("insights.mkt.cohorts.spend")}</th>
              <th scope="col" className={t.n}>{tr("insights.mkt.cohorts.ncac")}</th>
              <th scope="col" className={t.n}>{tr("insights.mkt.cohorts.ltv")}</th>
              <th scope="col" className={t.n}>{tr("insights.mkt.cohorts.ratio")}</th>
            </tr>
          </thead>
          <tbody>
            {[...data.cohorts].reverse().map((c, i) => {
              const point = data.cohortPoints[data.cohorts.length - 1 - i];
              return (
                <tr key={c.key}>
                  <th scope="row">{point?.title ?? c.key.slice(0, 7)}</th>
                  <td className={t.n}>{integer(c.customers)}</td>
                  <td className={t.n}>{money(c.spend)}</td>
                  <td className={t.n}>{money(c.ncac)}</td>
                  <td className={t.n}>{money(c.ltv)}</td>
                  <td className={t.n}>
                    {c.ratio === null ? "—" : `${decimal(c.ratio, 1)}×`}{" "}
                    <span className={t.muted}>{tr(c.mature ? "insights.mkt.cohorts.measured" : "insights.mkt.cohorts.projected")}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** The attribution tables: ShopifyQL, so they stream in after the KPI row. */
function PerformanceBody({ part }: { part: LivePart<MarketingPerformanceData | null> }) {
  const tr = getT();
  if (part.blockedReason || !part.value) {
    return (
      <Grid min={20}>
        <BlockedCard label={tr("insights.mkt.attr.title")} reason={part.blockedReason ?? "insights.mkt.state.unreadable"} />
      </Grid>
    );
  }
  const data = part.value;
  return (
    <>
      <Grid min={24} pin="attribution" label={tr("insights.mkt.attr.title")}>
        {data.providers.map((p) => (
          <ProviderCard key={p.id} provider={p} model={data.model} />
        ))}
      </Grid>

      <Grid min={30} pin="channels" label={tr("insights.mkt.channels.title")}>
        <Card title={tr("insights.mkt.channels.title")} span={3} aside={<span>{tr(`insights.mkt.model.${data.model}`)}</span>}>
          <ChannelAttributionTable rows={data.channels} />
          <AttributionNotes data={data} />
        </Card>
      </Grid>

      <Grid min={30} pin="paid-highlights" label={tr("insights.mkt.paid.title")}>
        <Card title={tr("insights.mkt.paid.title")} span={3} aside={<span>{tr("insights.mkt.paid.aside")}</span>}>
          <PaidHighlights providers={data.providers.filter((p) => p.kind !== null)} />
        </Card>
      </Grid>
    </>
  );
}

function formatFigure(value: number, kind: Kind): string {
  const { euros, integer, decimal } = getFormat();
  if (kind === "money") return euros(value);
  if (kind === "count") return integer(Math.round(value));
  return `${decimal(value, 2)}×`;
}

function FigureCard({ def, figures, compareLabel }: { def: Def; figures: Compared<ExecutiveFigures>; compareLabel: string }) {
  const tr = getT();
  const label = tr(`insights.mkt.kpi.${def.key}.label`);
  const tip = <InfoTip text={tr(`insights.mkt.kpi.${def.key}.tip`)} label={label} />;
  const now: Figure = figures.current[def.key];
  const before: Figure | undefined = figures.previous?.[def.key];
  if (now.value === null) {
    return (
      <KpiCard
        label={label}
        action={tip}
        value={<span className={t.muted}>—</span>}
        unit={<span className={styles.state}>{tr(`insights.mkt.state.${now.state}`)}</span>}
        sub={now.reason ? [{ label: tr(now.reason), value: "" }] : undefined}
      />
    );
  }
  const cur = figures.current;
  const sub =
    def.key === "shopifyRoas" && cur.providerRoas.value !== null
      ? [{ label: tr("insights.mkt.kpi.providerRoas.label"), value: formatFigure(cur.providerRoas.value, "ratio") }]
      : def.key === "ltvCac" && cur.ltv12.value !== null
        ? [{ label: tr("insights.mkt.kpi.ltv12.label"), value: formatFigure(cur.ltv12.value, "money") }]
        : def.key === "websiteNet" && cur.newCustomerNet.value !== null && now.value > 0
          ? [{ label: tr("insights.mkt.kpi.newShare"), value: getFormat().percentOf((cur.newCustomerNet.value / now.value) * 100, 0) }]
          : undefined;
  return (
    <KpiCard
      label={label}
      action={tip}
      value={formatFigure(now.value, def.kind)}
      unit={now.state === "estimated" ? <span className={styles.state}>{tr("insights.mkt.state.estimated")}</span> : undefined}
      delta={<DeltaChip current={now.value} previous={before?.value ?? null} polarity={def.polarity} compareLabel={compareLabel} />}
      sub={sub}
    />
  );
}

/**
 * One provider against Shopify: revenue, orders, new customers, ROAS, CPA and
 * CAC side by side, the difference, and the spend / claimed / credited bars.
 */
function ProviderCard({ provider: p, model }: { provider: ProviderComparison; model: string }) {
  const tr = getT();
  const { euros, integer, decimal, percentOf, age } = getFormat();
  const title = tr(`insights.mkt.provider.${p.id}`);
  const sync = p.lastSyncAt ? tr("insights.mkt.attr.synced", { ago: age(p.lastSyncAt) }) : null;
  if (!p.connected) {
    return (
      <Card title={title} aside={<span>{tr("insights.mkt.attr.notConnected")}</span>}>
        <p className={t.muted}>{tr(p.blockedReason ?? "insights.mkt.state.providerNotConnected")}</p>
      </Card>
    );
  }
  const money = (v: number | null | undefined) => (v === null || v === undefined ? "—" : euros(v));
  const ratio = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${decimal(v, 2)}×`);
  const count = (v: number | null | undefined) => (v === null || v === undefined ? "—" : integer(Math.round(v)));
  const diff = (d: { abs: number; pct: number | null } | null | undefined, fmt: (v: number) => string) =>
    !d ? "—" : `${d.abs >= 0 ? "+" : "−"}${fmt(Math.abs(d.abs))}${d.pct === null ? "" : ` (${d.pct >= 0 ? "+" : "−"}${percentOf(Math.abs(d.pct), 0)})`}`;
  const owned = p.kind === null;
  const rows: { label: string; tip: string; provider: string; shopify: string; difference: string }[] = [
    {
      label: tr("insights.mkt.attr.revenue"),
      tip: tr("insights.mkt.attr.revenueTip"),
      provider: money(p.provider?.revenue),
      shopify: money(p.shopify.totalSales),
      difference: diff(p.difference?.revenue, (v) => euros(v)),
    },
    {
      label: tr("insights.mkt.attr.orders"),
      tip: tr("insights.mkt.attr.ordersTip"),
      provider: count(p.provider?.conversions),
      shopify: count(p.shopify.orders),
      difference: diff(p.difference?.orders, (v) => integer(Math.round(v))),
    },
    {
      label: tr("insights.mkt.attr.newCustomers"),
      tip: tr("insights.mkt.attr.newCustomersTip"),
      provider: "—",
      shopify: count(p.shopify.newCustomers),
      difference: "—",
    },
  ];
  if (!owned) {
    rows.push(
      { label: tr("insights.mkt.attr.roas"), tip: tr("insights.mkt.attr.roasTip"), provider: ratio(p.provider?.roas), shopify: ratio(p.shopify.roasTotal), difference: "—" },
      { label: tr("insights.mkt.attr.cpa"), tip: tr("insights.mkt.attr.cpaTip"), provider: money(p.provider?.cpa), shopify: money(p.shopify.cpa), difference: "—" },
      { label: tr("insights.mkt.attr.cac"), tip: tr("insights.mkt.attr.cacTip"), provider: "—", shopify: money(p.shopify.cac), difference: "—" }
    );
  }
  return (
    <Card title={title} aside={sync ? <span>{sync}</span> : null}>
      <div className={t.wrap}>
        <table className={t.table}>
          <thead>
            <tr>
              <th scope="col">{tr("insights.mkt.attr.metric")}</th>
              <th scope="col" className={t.n}>{tr(owned ? "insights.mkt.attr.klaviyoSide" : "insights.mkt.attr.providerSide")}</th>
              <th scope="col" className={t.n}>{tr("insights.mkt.attr.shopifySide")}</th>
              <th scope="col" className={t.n}>{tr("insights.mkt.attr.difference")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <th scope="row">
                  {r.label}
                  <InfoTip text={r.tip} label={r.label} />
                </th>
                <td className={t.n}>{r.provider}</td>
                <td className={t.n}>{r.shopify}</td>
                <td className={t.n}>{r.difference}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className={styles.facts}>
        {!owned ? (
          <div>
            <dt>{tr("insights.mkt.attr.spend")}</dt>
            <dd>{money(p.spend)}</dd>
          </div>
        ) : null}
        <div>
          <dt>{tr("insights.mkt.attr.sessions")}</dt>
          <dd>{count(p.sessions)}</dd>
        </div>
        <div>
          <dt>{tr("insights.mkt.attr.cvr")}</dt>
          <dd>{p.conversionRate === null ? "—" : percentOf(p.conversionRate, 2)}</dd>
        </div>
        <div>
          <dt>{tr("insights.mkt.attr.aov")}</dt>
          <dd>{p.shopify.aov === null ? "—" : euros(p.shopify.aov, { cents: true })}</dd>
        </div>
        <div>
          <dt>{tr("insights.mkt.attr.rps")}</dt>
          <dd>{p.revenuePerSession === null ? "—" : euros(p.revenuePerSession, { cents: true })}</dd>
        </div>
        <div>
          <dt>{tr("insights.mkt.attr.newShare")}</dt>
          <dd>{p.shopify.newCustomerShare === null ? "—" : percentOf(p.shopify.newCustomerShare, 0)}</dd>
        </div>
      </dl>
      <CompareBarsServer
        bars={[
          ...(owned ? [] : [{ label: tr("insights.mkt.attr.spend"), value: p.spend, tone: "spend" as const }]),
          { label: tr("insights.mkt.attr.claimed", { name: title }), value: p.provider?.revenue ?? null, tone: "provider" as const },
          { label: tr("insights.mkt.attr.credited"), value: p.shopify.totalSales, tone: "shopify" as const },
        ]}
      />
      <p className={styles.note}>{tr(`insights.mkt.attr.note.${p.id}`, { model: tr(`insights.mkt.model.${model}`) })}</p>
    </Card>
  );
}

/** The bars, formatted on the server (the client island takes strings only). */
function CompareBarsServer({ bars }: { bars: { label: string; value: number | null; tone: "spend" | "provider" | "shopify" }[] }) {
  const { euros } = getFormat();
  return <CompareBars bars={bars.map((b) => ({ ...b, display: b.value === null ? "—" : euros(b.value) }))} />;
}

/** How the figures above were attributed, and how much of the website's revenue nothing could place. */
function AttributionNotes({ data }: { data: MarketingPerformanceData }) {
  const tr = getT();
  const { integer, percentOf } = getFormat();
  const c = data.coverage;
  return (
    <dl className={styles.notes}>
      <div>
        <dt>{tr("insights.mkt.notes.model")}</dt>
        <dd>{tr(`insights.mkt.model.${data.model}.long`)}</dd>
      </div>
      <div>
        <dt>{tr("insights.mkt.notes.windows")}</dt>
        <dd>{tr("insights.mkt.notes.windowsText")}</dd>
      </div>
      <div>
        <dt>{tr("insights.mkt.notes.revenue")}</dt>
        <dd>{tr("insights.mkt.notes.revenueText")}</dd>
      </div>
      <div>
        <dt>{tr("insights.mkt.notes.dates")}</dt>
        <dd>{tr("insights.mkt.notes.datesText")}</dd>
      </div>
      <div>
        <dt>{tr("insights.mkt.notes.coverage")}</dt>
        <dd>
          {c.knownShare === null
            ? "—"
            : tr("insights.mkt.notes.coverageText", { share: percentOf(c.knownShare, 0), unknown: integer(c.unknownOrders), orders: integer(c.orders) })}
        </dd>
      </div>
      <div>
        <dt>{tr("insights.mkt.notes.incrementality")}</dt>
        <dd>{tr("insights.mkt.notes.incrementalityText")}</dd>
      </div>
    </dl>
  );
}
