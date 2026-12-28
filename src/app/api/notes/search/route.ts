import { createClient } from "@/lib/supabase/server";
import { getServerSessionUser } from "@/lib/supabase/server-session";
import { NextRequest, NextResponse } from "next/server";
import { searchNotesByTitle } from "@/services/notes/notes.service";

/**
 * GET /api/notes/search?q=<query>
 * Search user's notes by title for the "Link to note" feature.
 */
export async function GET(request: NextRequest) {
 const supabase = await createClient();
 const user = await getServerSessionUser(supabase);

 if (!user) {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
 }

 const query = request.nextUrl.searchParams.get("q")?.trim() || "";
 const notes = await searchNotesByTitle(supabase, user.id, query, 10);

 return NextResponse.json({ notes });
}
