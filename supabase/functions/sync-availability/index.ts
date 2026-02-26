import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const platformSecret = Deno.env.get("ABIFOUND_API_SECRET");

    // Authenticate user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUser = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY") || "", {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseUser.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid authentication" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = claimsData.claims.sub as string;
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Get user's company_id
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("company_id")
      .eq("user_id", userId)
      .single();

    if (profileError || !profile?.company_id) {
      return new Response(
        JSON.stringify({ success: false, error: "No company linked to user" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const companyId = profile.company_id;

    // Fetch upcoming calendar events (next 4 weeks) — only start_at and end_at
    const now = new Date().toISOString();
    const fourWeeksLater = new Date(Date.now() + 28 * 24 * 60 * 60 * 1000).toISOString();

    const { data: events, error: eventsError } = await supabaseAdmin
      .from("calendar_events")
      .select("start_at, end_at")
      .eq("company_id", companyId)
      .gte("start_at", now)
      .lte("start_at", fourWeeksLater)
      .order("start_at", { ascending: true });

    if (eventsError) {
      console.error("Error fetching calendar events:", eventsError);
      throw new Error("Failed to fetch calendar events");
    }

    // Get all company member user IDs
    const { data: companyProfiles } = await supabaseAdmin
      .from("profiles")
      .select("user_id")
      .eq("company_id", companyId);

    const companyUserIds = (companyProfiles || []).map((p) => p.user_id);

    // Fetch availability slots for ALL company members
    const { data: slots, error: slotsError } = await supabaseAdmin
      .from("user_availability_slots")
      .select("day_of_week, start_time, end_time, is_enabled")
      .in("user_id", companyUserIds)
      .order("day_of_week")
      .order("start_time");

    if (slotsError) {
      console.error("Error fetching availability slots:", slotsError);
      throw new Error("Failed to fetch availability slots");
    }

    // Fetch preferred timezone
    const { data: tzSetting } = await supabaseAdmin
      .from("company_settings")
      .select("value")
      .eq("company_id", companyId)
      .eq("key", "calendar_timezone")
      .single();

    const timezone = tzSetting?.value || "UTC";

    // Build anonymized payload
    const unavailableBlocks = (events || []).map((e) => ({
      start: e.start_at,
      end: e.end_at,
    }));

    const preferredAvailability = (slots || []).map((s) => ({
      day_of_week: s.day_of_week,
      start_time: s.start_time,
      end_time: s.end_time,
      is_enabled: s.is_enabled,
    }));

    const outboundPayload = {
      action: "receive_availability",
      timestamp: new Date().toISOString(),
      payload: {
        company_uuid: companyId,
        synced_at: new Date().toISOString(),
        timezone,
        unavailable_blocks: unavailableBlocks,
        preferred_availability: preferredAvailability,
      },
    };

    // Get AbiVC endpoint
    const { data: setting } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", "abifound_api_endpoint")
      .single();

    if (!setting?.value) {
      return new Response(
        JSON.stringify({ success: false, error: "AbiVC API endpoint not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!platformSecret) {
      return new Response(
        JSON.stringify({ success: false, error: "Platform secret not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Syncing availability for company ${companyId}:`, {
      unavailable_blocks: unavailableBlocks.length,
      preferred_slots: preferredAvailability.length,
    });

    // Send to AbiVC
    const response = await fetch(setting.value, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-platform-secret": platformSecret,
      },
      body: JSON.stringify(outboundPayload),
    });

    const responseText = await response.text();
    let responseData;
    try {
      responseData = JSON.parse(responseText);
    } catch {
      responseData = { raw: responseText };
    }

    // Log to platform_sync_log
    await supabaseAdmin.from("platform_sync_log").insert({
      action: "sync_availability",
      direction: "outbound",
      status: response.ok ? "success" : "error",
      request_data: outboundPayload,
      response_data: responseData,
      error_message: response.ok ? null : `HTTP ${response.status}: ${responseText}`,
    });

    if (response.ok) {
      return new Response(
        JSON.stringify({ success: true, synced_at: outboundPayload.payload.synced_at }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } else {
      // Return 200 with success:false — this is a background sync, don't surface external API errors to the client
      console.warn(`AbiVC rejected availability sync: HTTP ${response.status}`, responseData);
      return new Response(
        JSON.stringify({ success: false, error: responseData.error || `HTTP ${response.status}`, synced: false }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
  } catch (error) {
    console.error("Error in sync-availability:", error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
