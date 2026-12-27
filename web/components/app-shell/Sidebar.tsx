"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import type { ComponentType } from "react";
import {
  AgentIcon,
  ChatIcon,
  CollapseIcon,
  ExternalLinkIcon,
  HomeIcon,
  InsightsIcon,
  OrdersIcon,
  SettingsIcon,
  SparkleIcon,
  StoreIcon,
  TicketIcon,
} from "@/components/icons";
import type { NavShop } from "@/lib/shop-context";
import { isShopPage, navHref, switchHref } from "@/lib/shop-switch.mjs";
import { ShopMenu } from "./ShopMenu";
import { useShopOnScreen } from "./use-shop-on-screen";
import { canAccessPath, canUseManagementChat } from "../../../scripts/lib/dashboard-auth.mjs";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/en";
import styles from "./Sidebar.module.css";

interface NavItem {
  /** A `nav.*` key in the dictionary. */
  labelKey: MessageKey;
  href: string;
  icon: ComponentType<{ size?: number }>;
  available: boolean;
  /** A chip beside the label, e.g. "Beta". */
  chipKey?: MessageKey;
  /**
   * Drawn only for roles this admits. Absent means every role that may open
   * `href` (drawn while the role is still unknown).
   */
  visibleTo?: (role: string | null) => boolean;
  /** A `nav.*` key: the item opens a section, drawn as a small heading above it. */
  sectionKey?: MessageKey;
}

const NAV: NavItem[] = [
  // The management chat. Hidden until the role is known, so the contact team
  // never sees a link that would only redirect them.
  {
    labelKey: "nav.home",
    href: "/home",
    icon: HomeIcon,
    available: true,
    chipKey: "nav.beta",
    visibleTo: (role) => canUseManagementChat(role),
  },
  // Points at the section, not at a panel. `isActive` is an exact match, so
  // every page under /insights passes "/insights" as its activeHref and the
  // panel tabs inside handle the rest.
  { labelKey: "nav.insights", href: "/insights", icon: InsightsIcon, available: true },
  { labelKey: "nav.tickets", href: "/tickets", icon: TicketIcon, available: true },
  // `/orders/[id]` passes "/orders" as its activeHref, as Insights does.
  { labelKey: "nav.orders", href: "/orders", icon: OrdersIcon, available: true },
  { labelKey: "nav.agentSetup", href: "/agent-setup", icon: AgentIcon, available: true },
  { labelKey: "nav.conversations", href: "/conversations", icon: ChatIcon, available: true },
  // The storefront advisor's own section: the dashboard and its chats. Closed to the roles
  // that may not see revenue (dashboard-auth.mjs), since it leads with it.
  {
    labelKey: "nav.storefrontDashboard",
    sectionKey: "nav.storefrontAgent",
    href: "/storefront-agent",
    icon: SparkleIcon,
    available: true,
    visibleTo: (role) => role !== null && canAccessPath(role, "/storefront-agent"),
  },
  // The advisor's chats read back, words and all; same roles as the Dashboard.
  {
    labelKey: "nav.storefrontChats",
    href: "/storefront-agent/conversations",
    icon: ChatIcon,
    available: true,
    visibleTo: (role) => role !== null && canAccessPath(role, "/storefront-agent/conversations"),
  },
  { labelKey: "nav.settings", href: "/settings", icon: SettingsIcon, available: true },
];

interface SidebarProps {
  activeHref: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  /**
   * Called on a nav click, with the link's own event. The shell uses it to close
   * the mobile slide-over and to run the navigation itself, so the page can say
   * it is loading (see AppShell).
   */
  onNavigate?: (event: MouseEvent<HTMLAnchorElement>, href: string, label: string) => void;
  /**
   * How many Conversations still need somebody, rendered as a badge.
   *
   * THE MITIGATION FOR ROUTING THEM OFF THE TICKETS QUEUE. Those threads used to
   * sit in the queue where they could not be missed; they now have a page of
   * their own, and the documented failure of that arrangement was three L3
   * threads awaiting a human behind a nav item nobody opened. A count on the nav
   * is how the page asks to be opened. Zero renders nothing.
   */
  openConversations?: number;
  /** How many Tickets are not closed or resolved. Zero renders nothing. */
  openTickets?: number;
  /**
   * How many orders are waiting to ship (`open_orders()`'s rule, so an order
   * refunded instead of shipped is not one). Zero renders nothing.
   */
  unfulfilledOrders?: number;
  /** The signed-in role, or null while it is still being fetched. */
  role?: string | null;
  /** Called with where a pick in the shop switcher goes; the shell navigates. */
  onSwitchShop?: (href: string, label: string) => void;
}

export function Sidebar({
  activeHref,
  collapsed,
  onToggleCollapse,
  onNavigate,
  openConversations = 0,
  openTickets = 0,
  unfulfilledOrders = 0,
  role = null,
  onSwitchShop,
}: SidebarProps) {
  const t = useT();
  // THE SHOP ON SCREEN, picked here (web/lib/shop-switch.mjs): its name, mark
  // and storefront come from `shops` (all were literals once: « Qiriness »,
  // https://qiriness.com). Another shop has no tickets, orders or agent, so only
  // its per-shop sections are listed while it is on screen.
  const { shops, shop, pathname, search } = useShopOnScreen();
  const pickShop = (target: NavShop) => {
    const href = switchHref({ pathname, search, target });
    if (href) onSwitchShop?.(href, target.name);
  };
  // Tickets is the queue to work, so it gets the warning colour; Conversations and
  // Orders are grey, present but not competing with it.
  const badges: Record<string, { count: number; key: string; muted: boolean }> = {
    "/tickets": { count: openTickets, key: "badge.tickets", muted: false },
    "/conversations": { count: openConversations, key: "badge.conversations", muted: true },
    "/orders": { count: unfulfilledOrders, key: "badge.orders", muted: true },
  };

  return (
    <nav
      className={`${styles.sidebar} ${collapsed ? styles.collapsed : ""}`}
      aria-label={t("nav.primary")}
    >
      <ShopMenu shops={shops} current={shop} collapsed={collapsed} onPick={pickShop} />

      <ul className={styles.navList}>
        {NAV.filter((item) => (item.visibleTo ? item.visibleTo(role) : role === null || canAccessPath(role, item.href)) && (shop.desk || isShopPage(item.href))).map((item) => {
          const Icon = item.icon;
          const isActive = item.available && item.href === activeHref;
          const badge = badges[item.href];

          if (!item.available) {
            return (
              <li key={item.labelKey}>
                <span
                  className={styles.navItem}
                  aria-disabled="true"
                  title={t("nav.availableSoon")}
                >
                  <Icon size={19} />
                  {!collapsed && (
                    <>
                      <span className={styles.navLabel}>{t(item.labelKey)}</span>
                      <span className={styles.soon}>{t("nav.soon")}</span>
                    </>
                  )}
                </span>
              </li>
            );
          }

          return (
            <li key={item.labelKey}>
              {item.sectionKey ? (
                collapsed ? (
                  <span className={styles.sectionRule} aria-hidden="true" />
                ) : (
                  <span className={styles.sectionHead}>{t(item.sectionKey)}</span>
                )
              ) : null}
              <Link
                href={navHref(item.href, shop, shops.length)}
                className={`${styles.navItem} ${styles.navLink} ${
                  isActive ? styles.active : ""
                }`}
                aria-current={isActive ? "page" : undefined}
                onClick={(event) => onNavigate?.(event, navHref(item.href, shop, shops.length), t(item.labelKey))}
              >
                <Icon size={19} />
                {!collapsed && <span className={styles.navLabel}>{t(item.labelKey)}</span>}
                {!collapsed && item.chipKey && <span className={styles.chip}>{t(item.chipKey)}</span>}
                {/* Hidden on the collapsed rail, with the label and chip: the
                    rail is icons only, and a number there crowds the icon. */}
                {!collapsed && badge && badge.count > 0 && (
                  <span
                    className={`${styles.badge} ${badge.muted ? styles.badgeMuted : ""}`}
                    title={t(badge.key, { count: badge.count })}
                  >
                    {badge.count}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className={styles.footer}>
        <a
          className={styles.store}
          href={shop.storefrontUrl ?? undefined}
          target="_blank"
          rel="noreferrer noopener"
          title={t("nav.openStore", { store: shop.name })}
        >
          <span className={styles.storeIcon}>
            <StoreIcon size={18} />
          </span>
          {!collapsed && (
            <span className={styles.storeText}>
              <span className={styles.storeName}>{shop.name}</span>
              <span className={styles.storeMeta}>{t("nav.shopifyStore")}</span>
            </span>
          )}
          {!collapsed && <ExternalLinkIcon size={15} className={styles.storeExternal} />}
        </a>

        <button
          type="button"
          className={styles.collapseBtn}
          onClick={onToggleCollapse}
          aria-pressed={collapsed}
        >
          <CollapseIcon size={18} className={collapsed ? styles.flip : ""} />
          {!collapsed && <span>{t("nav.collapse")}</span>}
        </button>
      </div>
    </nav>
  );
}
