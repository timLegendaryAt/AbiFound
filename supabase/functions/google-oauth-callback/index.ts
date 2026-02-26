import { createClient } from "npm:@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SITE_URL = Deno.env.get("SITE_URL") || "https://friendly-fam-portal.lovable.app";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const error = url.searchParams.get("error");

    if (error) {
      console.error("OAuth error from Google:", error);
      return Response.redirect(`${SITE_URL}/calendar?error=${encodeURIComponent(error)}`, 302);
    }

    if (!code || !state) {
      console.error("Missing code or state parameter");
      return Response.redirect(`${SITE_URL}/calendar?error=missing_params`, 302);
    }

    let stateData: { companyId: string; userId: string };
    try {
      stateData = JSON.parse(atob(state));
    } catch {
      console.error("Invalid state parameter");
      return Response.redirect(`${SITE_URL}/calendar?error=invalid_state`, 302);
    }

    const { companyId, userId } = stateData;
    console.log("Processing OAuth callback for company:", companyId, "user:", userId);

    // Exchange code for tokens
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: Deno.env.get("GOOGLE_CLIENT_ID")!,
        client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET")!,
        redirect_uri: `${Deno.env.get("SUPABASE_URL")}/functions/v1/google-oauth-callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      console.error("Token exchange failed:", errorData);
      return Response.redirect(`${SITE_URL}/calendar?error=token_exchange_failed`, 302);
    }

    const tokens = await tokenResponse.json();
    console.log("Token exchange successful");

    // Get user info from Google
    const userInfoResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });

    let googleEmail = null;
    if (userInfoResponse.ok) {
      const userInfo = await userInfoResponse.json();
      googleEmail = userInfo.email;
      console.log("Retrieved Google user email:", googleEmail);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const expiresAt = tokens.expires_in
      ? new Date(Date.now() + tokens.expires_in * 1000).toISOString()
      : null;

    // Build upsert payload — only include refresh_token if Google returned one.
    // On re-auth, Google may not return a new refresh_token; we must not overwrite with null.
    const upsertPayload: Record<string, unknown> = {
      company_id: companyId,
      user_id: userId,
      provider: "google_calendar",
      access_token: tokens.access_token,
      expires_at: expiresAt,
      scopes: ["calendar.events", "meetings.space.created"],
      metadata: { email: googleEmail },
    };
    if (tokens.refresh_token) {
      upsertPayload.refresh_token = tokens.refresh_token;
    }

    const { error: upsertError } = await supabase
      .from("company_oauth_tokens")
      .upsert(upsertPayload, { onConflict: "company_id,provider,user_id" });

    if (upsertError) {
      console.error("Error storing tokens:", upsertError);
      return Response.redirect(`${SITE_URL}/calendar?error=storage_failed`, 302);
    }

    console.log("Tokens stored successfully for company:", companyId, "user:", userId);
    return Response.redirect(`${SITE_URL}/calendar?google_connected=true`, 302);
  } catch (err) {
    console.error("Unexpected error in OAuth callback:", err);
    return Response.redirect(`${SITE_URL}/calendar?error=unexpected_error`, 302);
  }
});
