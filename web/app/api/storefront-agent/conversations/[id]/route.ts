import { NextResponse } from "next/server";
import { advisorShops } from "@/lib/server/storefront-agent/dashboard-service";
import { getStorefrontConversation } from "@/lib/server/storefront-agent/conversations-service";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** One storefront advisor conversation, folded (conversation-view.mjs). 404 outside the advisor's shops. */
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const detail = await getStorefrontConversation(advisorShops(), params.id);
    if (!detail) return NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
    return NextResponse.json(detail, { headers: NO_STORE });
  } catch (error) {
    console.error("[storefront conversations] read failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "The conversation could not be read." }, { status: 500, headers: NO_STORE });
  }
}
