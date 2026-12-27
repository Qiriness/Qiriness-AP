import { NextResponse } from "next/server";
import { advisorShops } from "@/lib/server/storefront-agent/dashboard-service";
import { conversationDays, conversationSearch, listStorefrontConversations } from "@/lib/server/storefront-agent/conversations-service";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * The storefront advisor's conversations: `?days=7|30|90|365&q=<words>`.
 * Closed to the contact team with the Storefront Agent page (dashboard-auth.mjs).
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const list = await listStorefrontConversations(
      advisorShops(),
      conversationDays(url.searchParams.get("days") ?? undefined),
      conversationSearch(url.searchParams.get("q") ?? undefined)
    );
    return NextResponse.json(list, { headers: NO_STORE });
  } catch (error) {
    console.error("[storefront conversations] list failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "The conversations could not be read." }, { status: 500, headers: NO_STORE });
  }
}
