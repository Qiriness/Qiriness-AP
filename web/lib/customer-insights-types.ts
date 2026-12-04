/**
 * The redesigned Customers panel's data contract: what customer-insights-service
 * returns and the Customers components draw. Isomorphic (types only).
 */

import type { AttributionModel } from "./marketing-types";
import type { BucketState } from "./types";

export type CustomerSource = "meta" | "google" | "organic" | "email" | "direct" | "referral" | "other" | "unattributed";
export type CustomerSegmentId = "vip" | "active_repeat" | "one_time" | "at_risk" | "lapsed";
export type CohortState = "complete" | "partial" | "pending";

/** A wall-clock window, as the range carries it. */
export interface Window {
  from: string;
  to: string;
}

/** New against returning over one window: distinct customers, their orders and net revenue. */
export interface CustomerSplit {
  customers: number;
  newCustomers: number;
  returningCustomers: number;
  newOrders: number;
  returningOrders: number;
  newRevenue: number;
  returningRevenue: number;
}

/**
 * A rate or an average read on a first-purchase cohort old enough for it.
 * `value` is null when the cohort is empty or falls before the order history.
 */
export interface CohortFigure {
  value: number | null;
  customers: number;
  window: Window | null;
}

export interface CustomerOverview {
  current: CustomerSplit;
  previous: CustomerSplit | null;
  repeat: { current: CohortFigure; previous: CohortFigure | null };
  ltv: { current: CohortFigure; previous: CohortFigure | null };
}

export interface CustomerTrendPoint {
  key: string;
  label: string;
  title: string;
  state: BucketState;
  newCustomers: number;
  returningCustomers: number;
  newRevenue: number;
  returningRevenue: number;
}

export interface CohortCellData {
  days: number;
  state: CohortState;
  rate: number | null;
  eligible: number;
  repeaters: number;
}

export interface CohortRow {
  key: string;
  label: string;
  title: string;
  customers: number;
  cells: CohortCellData[];
  /** Average net revenue in the first year, when every customer of the cohort has had one. */
  ltv: number | null;
}

export interface SegmentFigure {
  id: CustomerSegmentId;
  customers: number;
  lifetimeRevenue: number;
  rangeRevenue: number;
  rangeCustomers: number;
  orders: number;
}

export interface CustomerSegments {
  segments: SegmentFigure[];
  customers: number;
  rangeRevenue: number;
  /** False when the shop has no VIP rule: nobody is VIP and the card says why. */
  vipRule: boolean;
  activeDays: number;
  lapsedDays: number;
}

export interface ProductLoyaltyRow {
  productId: string;
  title: string;
  cohort: number;
  repeaters: number;
  sameProduct: number;
  rate: number;
}

export interface ProductLoyalty {
  rows: ProductLoyaltyRow[];
  /** The repeat rate of every first-time buyer of the same window: the line each bar is read against. */
  baseline: number | null;
  baselineCohort: number;
  window: Window;
  days: number;
  minCohort: number;
}

export interface CustomerInsights {
  overview: CustomerOverview;
  trend: CustomerTrendPoint[];
  cohorts: CohortRow[];
  /** Cohort months for the repeat-rate and LTV sparklines (complete ones only, oldest first). */
  repeatSpark: number[];
  ltvSpark: number[];
  segments: CustomerSegments;
  products: ProductLoyalty;
  repeatDays: number;
  ltvDays: number;
  windows: number[];
}

export interface SourceRow {
  source: CustomerSource;
  newCount: number;
  newRevenue: number;
  returningCount: number;
  returningRevenue: number;
}

export interface SourceQuality {
  source: CustomerSource;
  /** Customers of the repeat cohort acquired through this source. */
  customers: number;
  repeatRate: number | null;
  ltvCustomers: number;
  ltv: number | null;
}

export interface CustomerSources {
  model: AttributionModel;
  rows: SourceRow[];
  quality: SourceQuality[] | null;
  /** Why quality is missing, as an i18n key. */
  qualityReason: string | null;
  repeatWindow: Window;
  ltvWindow: Window;
  /** The first-orders read hit its row limit: quality is a floor. */
  truncated: boolean;
}
