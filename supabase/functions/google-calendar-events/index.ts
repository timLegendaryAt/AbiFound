import { createClient } from "npm:@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
};

const GOOGLE_CALENDAR_API = "https://www.googleapis.com/calendar/v3";

async function getValidAccessToken(adminSupabase: any, tokenData: any): Promise<string | null> {
  let accessToken = tokenData.access_token;

  if (tokenData.expires_at && new Date(tokenData.expires_at) < new Date(Date.now() + 5 * 60 * 1000)) {
    console.log("Token expired, refreshing...");
    
    if (!tokenData.refresh_token) {
      console.error("No refresh token available");
      return null;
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
      return null;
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

  return accessToken;
}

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

    const body = await req.json();
    const { companyId, userId, eventId, changes, event } = body;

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
      return new Response(
        JSON.stringify({ error: "Google Calendar not connected" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const accessToken = await getValidAccessToken(adminSupabase, tokenData);
    if (!accessToken) {
      return new Response(
        JSON.stringify({ error: "Failed to get valid access token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // POST - Create new event
    if (req.method === "POST") {
      if (!event) {
        return new Response(
          JSON.stringify({ error: "event object is required for POST" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const isAllDay = event.allDay ?? false;
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

      const createPayload: any = {
        summary: event.title,
        description: event.description || undefined,
        location: event.location || undefined,
      };

      // Add attendees if provided — Google will send invite emails automatically
      if (event.attendees && event.attendees.length > 0) {
        createPayload.attendees = event.attendees.map((a: any) => ({
          email: a.email,
          displayName: a.name || undefined,
        }));
      }

      if (isAllDay) {
        createPayload.start = { date: event.startAt.split("T")[0] };
        createPayload.end = { date: event.endAt.split("T")[0] };
      } else {
        createPayload.start = { dateTime: event.startAt, timeZone: timezone };
        createPayload.end = { dateTime: event.endAt, timeZone: timezone };
      }

      const createResponse = await fetch(
        `${GOOGLE_CALENDAR_API}/calendars/primary/events`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
          body: JSON.stringify(createPayload),
        }
      );

      if (!createResponse.ok) {
        const errorText = await createResponse.text();
        console.error("Failed to create Google Calendar event:", errorText);
        return new Response(
          JSON.stringify({ error: "Failed to create event", details: errorText }),
          { status: createResponse.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const createdEvent = await createResponse.json();
      return new Response(
        JSON.stringify({ success: true, event: createdEvent }),
        { status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!eventId) {
      return new Response(
        JSON.stringify({ error: "eventId is required for PATCH/DELETE" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // DELETE
    if (req.method === "DELETE") {
      const deleteResponse = await fetch(
        `${GOOGLE_CALENDAR_API}/calendars/primary/events/${eventId}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } }
      );

      if (!deleteResponse.ok) {
        const errorText = await deleteResponse.text();
        return new Response(
          JSON.stringify({ error: "Failed to delete event", details: errorText }),
          { status: deleteResponse.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ success: true }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // PATCH - Update
    if (req.method === "PATCH") {
      const getResponse = await fetch(
        `${GOOGLE_CALENDAR_API}/calendars/primary/events/${eventId}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );

      if (!getResponse.ok) {
        const errorText = await getResponse.text();
        return new Response(
          JSON.stringify({ error: "Failed to get event", details: errorText }),
          { status: getResponse.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const existingEvent = await getResponse.json();
      const updatePayload: any = { ...existingEvent };

      if (changes.title !== undefined) updatePayload.summary = changes.title;
      if (changes.description !== undefined) updatePayload.description = changes.description;
      if (changes.location !== undefined) updatePayload.location = changes.location;

      if (changes.startAt || changes.endAt) {
        const isAllDay = changes.allDay ?? !!existingEvent.start?.date;
        if (changes.startAt) {
          updatePayload.start = isAllDay
            ? { date: changes.startAt.split("T")[0] }
            : { dateTime: changes.startAt, timeZone: existingEvent.start?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone };
        }
        if (changes.endAt) {
          updatePayload.end = isAllDay
            ? { date: changes.endAt.split("T")[0] }
            : { dateTime: changes.endAt, timeZone: existingEvent.end?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone };
        }
      }

      const updateResponse = await fetch(
        `${GOOGLE_CALENDAR_API}/calendars/primary/events/${eventId}`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
          body: JSON.stringify(updatePayload),
        }
      );

      if (!updateResponse.ok) {
        const errorText = await updateResponse.text();
        return new Response(
          JSON.stringify({ error: "Failed to update event", details: errorText }),
          { status: updateResponse.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const updatedEvent = await updateResponse.json();
      return new Response(
        JSON.stringify({ success: true, event: updatedEvent }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error in google-calendar-events:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
