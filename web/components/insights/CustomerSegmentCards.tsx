import type { CustomerSegments } from "@/lib/customer-insights-types";
import { getFormat, getT } from "@/lib/i18n/server";
import { Grid } from "./InsightsKit";
import styles from "./CustomerSegmentCards.module.css";

/**
 * Five mutually exclusive segments of every customer who ever bought (own
 * store), as they stand today: how many, their share of customers, and their
 * share of the range's revenue. Membership is decided in SQL in one order —
 * VIP (the shop's rule), lapsed, active repeat, at risk, one-time — so each
 * customer is counted once. Server-rendered.
 */
export function CustomerSegmentCards({ data }: { data: CustomerSegments }) {
  const t = getT();
  const { integer, euros, percent } = getFormat();
  const params = { active: data.activeDays, lapsed: data.lapsedDays };

  return (
    <Grid min={11} pin="cx-segments" label={t("insights.cx.segments")}>
      {data.segments.map((s) => {
        const customerShare = data.customers > 0 ? s.customers / data.customers : 0;
        const revenueShare = data.rangeRevenue > 0 ? s.rangeRevenue / data.rangeRevenue : 0;
        const noRule = s.id === "vip" && !data.vipRule;
        return (
          <section key={s.id} className={`${styles.card} ${styles[s.id] ?? ""}`}>
            <header className={styles.head}>
              <h3 className={styles.name}>{t(`insights.cx.segment.${s.id}`)}</h3>
              <p className={styles.rule}>{noRule ? t("insights.cx.segment.vipNoRule") : t(`insights.cx.segment.${s.id}Rule`, params)}</p>
            </header>
            <p className={styles.figure}>
              <span className={styles.count}>{integer(s.customers)}</span>
              <span className={styles.pct}>{percent(customerShare, 1, 0)}</span>
            </p>
            <span className={styles.track} title={t("insights.cx.segment.shareOfCustomers")}>
              <span className={styles.fill} style={{ width: `${(customerShare * 100).toFixed(1)}%` }} />
            </span>
            <dl className={styles.facts}>
              <div>
                <dt>{t("insights.cx.segment.revenueInRange")}</dt>
                <dd>
                  {euros(s.rangeRevenue)} <span className={styles.muted}>· {percent(revenueShare, 1, 0)}</span>
                </dd>
              </div>
              <div>
                <dt>{t("insights.cx.segment.lifetime")}</dt>
                <dd>{s.customers > 0 ? euros(s.lifetimeRevenue / s.customers) : "—"}</dd>
              </div>
            </dl>
          </section>
        );
      })}
    </Grid>
  );
}
