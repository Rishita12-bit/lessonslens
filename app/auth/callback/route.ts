import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const oauthError =
    requestUrl.searchParams.get("error_description") ||
    requestUrl.searchParams.get("error");

  const redirectWithError = (message: string) =>
    NextResponse.redirect(
      new URL(
        `/?authError=${encodeURIComponent(message.slice(0, 200))}`,
        requestUrl.origin
      )
    );

  if (oauthError) {
    return redirectWithError(oauthError);
  }

  if (code) {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return redirectWithError("Cloud sign-in is not configured.");
    }
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return redirectWithError(error.message);
    }
  }

  return NextResponse.redirect(new URL("/", requestUrl.origin));
}
