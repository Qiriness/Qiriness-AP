import { redirect } from "next/navigation";
import { canAccessPath, fallbackPath } from "../../../../scripts/lib/dashboard-auth.mjs";
import { AppShell } from "@/components/app-shell/AppShell";
import { StorefrontChatsView } from "@/components/storefront-agent/StorefrontChatsView";
import { getSession } from "@/lib/server/auth";
import { navBadgeCounts } from "@/lib/server/conversation-badge";
import { timed } from "@/lib/server/timing";
import { advisorShops } from "@/lib/server/storefront-agent/dashboard-service";
import {
  CONVERSATION_PERIODS,
  conversationDays,
  conversationSearch,
  listStorefrontConversations,
} from "@/lib/server/storefront-agent/conversations-service";
import type { SearchParams } from "@/lib/server/insights/context";
import type { ConversationList } from "@/lib/storefront-conversation-types";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export const metadata = { title: "Storefront Agent · Chat history" };

/**
 * Storefront Agent → Chat history: the storefront advisor's conversations,
 * read back like the ticket queue (a list of cards, the transcript beside it)
 * without the ticket machinery: no category, assignment, priority or status.
 *
 * The period (`?days=`) and the search (`?q=`) are read here; the intent,
 * language and flag filters run in the browser over the list. A chat opened
 * (`?id=`) is fetched from /api/storefront-agent/conversations/[id].
 */
export default async function StorefrontChatsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canAccessPath(session.role, "/storefront-agent/conversations")) redirect(fallbackPath(session.role));

  const badgesRead = timed("storefront chats badges", navBadgeCounts());
  const t = getT();
  const shops = advisorShops();
  const days = conversationDays(searchParams.days);
  const search = conversationSearch(searchParams.q);
  const selected = typeof searchParams.id === "string" ? searchParams.id : null;

  let list: ConversationList | null = null;
  let error: string | null = null;
  if (!shops.length) {
    error = t("storefrontAgent.notConfigured");
  } else {
    try {
      list = await timed(`storefront chats (${days}d)`, listStorefrontConversations(shops, days, search));
    } catch (e) {
      console.error("[storefront chats] list failed", e instanceof Error ? e.message : e);
      error = t("storefrontChats.loadFailed");
    }
  }

  return (
    <AppShell activeHref="/storefront-agent/conversations" {...await badgesRead}>
      <StorefrontChatsView
        list={list}
        error={error}
        days={days}
        search={search}
        periods={[...CONVERSATION_PERIODS]}
        initialSelected={selected}
      />
    </AppShell>
  );
}
