import { Suspense } from "react";
import { InsightsPage } from "@/components/insights/InsightsPage";
import { CustomersView } from "@/components/insights/CustomersView";
import { CustomerOverview } from "@/components/insights/CustomerOverview";
import { CustomerEvolution } from "@/components/insights/CustomerEvolution";
import { CustomerSources } from "@/components/insights/CustomerSources";
import { CustomerSegmentCards } from "@/components/insights/CustomerSegmentCards";
import { CohortHeatmap } from "@/components/insights/CohortHeatmap";
import { ProductLoyaltyChart } from "@/components/insights/ProductLoyaltyChart";
import { Await, Card, Grid, LoadingNote, PanelError, SectionLabel } from "@/components/insights/InsightsKit";
import { getCustomersPanel } from "@/lib/server/insights/customers-service";
import { attributionFrom, getCustomerInsights, getCustomerSources } from "@/lib/server/insights/customer-insights-service";
import type { SearchParams } from "@/lib/server/insights/context";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export const metadata = { title: "Customers · Insights" };

/**
 * Who the customers are, where they come from, how they behave, whether they
 * return — then the VIP rule, the Segment Finder and support at the bottom.
 *
 * Every figure counts PEOPLE on the own store: marketplaces mint one customer
 * per order, so the platform control stays disabled. The sources card waits on
 * Shopify (ShopifyQL) and streams in on its own; nothing else waits for it.
 * The attribution model is URL state (`?attr=`), shared with Marketing.
 */
export default function CustomersInsightsPage({ searchParams }: { searchParams: SearchParams }) {
  const model = attributionFrom(searchParams.attr);
  return (
    <InsightsPage
      active="customers"
      scope={{
        range: true,
        platform: false,
        platformReason: "insights.customers.platformReason",
      }}
      searchParams={searchParams}
      render={async (ctx) => {
        const t = getT();
        const sources = getCustomerSources(ctx, model);
        const [panel, insights] = await Promise.all([getCustomersPanel(ctx.shopId), getCustomerInsights(ctx)]);
        const top = (
          <>
            <SectionLabel aside={t("insights.cx.overviewAside")}>{t("insights.cx.overview")}</SectionLabel>
            <CustomerOverview data={insights} compareLabel={ctx.range.compareLabel} />

            <Grid min={30} pin="cx-evolution" label={t("insights.cx.evolutionRow")}>
              <CustomerEvolution points={insights.trend} />
              <Suspense
                fallback={
                  <Card title={t("insights.cx.sources.title")}>
                    <LoadingNote />
                  </Card>
                }
              >
                <Await promise={sources}>
                  {(data) => ("error" in data ? <PanelError message={data.error} /> : <CustomerSources data={data} />)}
                </Await>
              </Suspense>
            </Grid>

            <SectionLabel aside={t("insights.cx.segmentsAside")}>{t("insights.cx.segments")}</SectionLabel>
            <CustomerSegmentCards data={insights.segments} />

            <SectionLabel aside={t("insights.cx.loyaltyAside")}>{t("insights.cx.loyalty")}</SectionLabel>
            <Grid min={30} pin="cx-retention" label={t("insights.cx.loyalty")}>
              <CohortHeatmap rows={insights.cohorts} windows={insights.windows} />
              <ProductLoyaltyChart data={insights.products} />
            </Grid>
          </>
        );
        return <CustomersView panel={panel} top={top} />;
      }}
    />
  );
}
