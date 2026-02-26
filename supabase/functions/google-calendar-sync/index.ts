import { createClient } from "npm:@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const GOOGLE_CALENDAR_API = "https://www.googleapis.com/calendar/v3";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { companyId, userId, startDate, endDate } = await req.json();

    if (!companyId) {
      return new Response(
        JSON.stringify({ error: "companyId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const effectiveUserId = userId || claimsData.claims.sub;

    const adminSupabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: tokenData, error: tokenError } = await adminSupabase
      .from("company_oauth_tokens")
      .select("*")
      .eq("company_id", companyId)
      .eq("provider", "google_calendar")
      .eq("user_id", effectiveUserId)
      .single();

    if (tokenError || !tokenData) {
      console.log("No Google Calendar connection found for company:", companyId);
      return new Response(
        JSON.stringify({ events: [], connected: false }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let accessToken = tokenData.access_token;
    const tokenMeta = (tokenData.metadata as Record<string, unknown>) || {};

    // Check if token is expired or expiring within 5 minutes and refresh proactively
    const fiveMinutesFromNow = new Date(Date.now() + 5 * 60 * 1000);
    if (tokenData.expires_at && new Date(tokenData.expires_at) < fiveMinutesFromNow) {
      console.log("Token expired, refreshing...");
      
      if (!tokenData.refresh_token) {
        console.error("No refresh token available");
        return new Response(
          JSON.stringify({ events: [], connected: false, error: "token_expired" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const refreshResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: Deno.env.get("GOOGLE_CLIENT_ID")!,
          client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET")!,
          refresh_token: tokenData.refresh_token,
          grant_type: "refresh_token",
        }),
      });

      if (!refreshResponse.ok) {
        console.error("Token refresh failed");
        return new Response(
          JSON.stringify({ events: [], connected: false, error: "refresh_failed" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const newTokens = await refreshResponse.json();
      accessToken = newTokens.access_token;

      const expiresAt = newTokens.expires_in
        ? new Date(Date.now() + newTokens.expires_in * 1000).toISOString()
        : null;

      await adminSupabase
        .from("company_oauth_tokens")
        .update({ access_token: accessToken, expires_at: expiresAt })
        .eq("id", tokenData.id);

      console.log("Token refreshed successfully");
    }

    // Normalize to full RFC 3339 timestamps — Google API rejects plain date strings like "2026-02-19"
    const normalizeToISO = (dateStr: string) => {
      if (!dateStr) return new Date().toISOString();
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return new Date(dateStr + "T00:00:00Z").toISOString();
      }
      return new Date(dateStr).toISOString();
    };

    const timeMin = normalizeToISO(startDate || new Date().toISOString());
    const timeMax = normalizeToISO(endDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString());

    const calendarUrl = `${GOOGLE_CALENDAR_API}/calendars/primary/events?` +
      new URLSearchParams({
        timeMin,
        timeMax,
        singleEvents: "true",
        orderBy: "startTime",
        maxResults: "100",
      });

    const eventsResponse = await fetch(calendarUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!eventsResponse.ok) {
      const errorText = await eventsResponse.text();
      console.error("Failed to fetch Google Calendar events:", errorText);
      return new Response(
        JSON.stringify({ events: [], connected: true, error: "fetch_failed" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const calendarData = await eventsResponse.json();
    console.log("Fetched", calendarData.items?.length || 0, "events from Google Calendar");

    // Backfill email after successful fetch
    if (!tokenMeta.email) {
      try {
        const calListRes = await fetch(`${GOOGLE_CALENDAR_API}/users/me/calendarList/primary`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (calListRes.ok) {
          const calListData = await calListRes.json();
          if (calListData.id && calListData.id.includes("@")) {
            tokenMeta.email = calListData.id;
            await adminSupabase
              .from("company_oauth_tokens")
              .update({ metadata: tokenMeta })
              .eq("id", tokenData.id);
            console.log("[EMAIL BACKFILL] Success:", calListData.id);
          }
        } else {
          const firstEvent = calendarData.items?.[0];
          const creatorEmail = firstEvent?.creator?.email || firstEvent?.organizer?.email;
          if (creatorEmail && creatorEmail.includes("@")) {
            tokenMeta.email = creatorEmail;
            await adminSupabase
              .from("company_oauth_tokens")
              .update({ metadata: tokenMeta })
              .eq("id", tokenData.id);
          }
        }
      } catch (e) {
        console.error("[EMAIL BACKFILL] Error:", e);
      }
    }

    // Transform to TemporalEntity format
    const events = (calendarData.items || []).map((event: any) => ({
      id: `google_${event.id}`,
      sourceId: event.id,
      sourceType: "EXTERNAL_GOOGLE",
      title: event.summary || "(No title)",
      startAt: event.start?.dateTime || event.start?.date,
      endAt: event.end?.dateTime || event.end?.date,
      allDay: !!event.start?.date && !event.start?.dateTime,
      isReadOnly: false,
      metadata: {
        description: event.description,
        location: event.location,
        htmlLink: event.htmlLink,
        conferencing: event.conferenceData?.entryPoints?.[0]?.uri,
        attendees: event.attendees,
      },
    }));

    return new Response(
      JSON.stringify({ events, connected: true, email: tokenMeta.email || null }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error in google-calendar-sync:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
