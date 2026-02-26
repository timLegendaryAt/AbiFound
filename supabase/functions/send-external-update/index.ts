import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SendUpdateRequest {
  update_id: string;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const platformSecret = Deno.env.get("ABIFOUND_API_SECRET");

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing Supabase environment variables");
    }

    // Initialize Supabase client with service role for admin access
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Verify user authentication
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUser = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY") || "", {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await supabaseUser.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid authentication" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse request body
    const { update_id } = await req.json() as SendUpdateRequest;

    if (!update_id) {
      return new Response(
        JSON.stringify({ success: false, error: "update_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch the update
    const { data: update, error: updateError } = await supabaseAdmin
      .from("updates")
      .select("*")
      .eq("id", update_id)
      .single();

    if (updateError || !update) {
      return new Response(
        JSON.stringify({ success: false, error: "Update not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch the author's profile to get their company_id
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("company_id")
      .eq("user_id", update.author_id)
      .single();

    if (profileError || !profile?.company_id) {
      // No company linked, skip sync
      return new Response(
        JSON.stringify({ 
          success: true, 
          skipped: true, 
          reason: "Author has no company linked" 
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // UNIFIED UUID ARCHITECTURE: company.id IS the UUID used across platforms
    const { data: company, error: companyError } = await supabaseAdmin
      .from("companies")
      .select("id, name")
      .eq("id", profile.company_id)
      .single();

    if (companyError || !company) {
      // Company not found, skip sync
      return new Response(
        JSON.stringify({ 
          success: true, 
          skipped: true, 
          reason: "Company not found" 
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch the AbiVC API endpoint from app_settings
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

    // Build the payload for AbiVC - use company.id directly as the UUID
    const outboundPayload = {
      action: "receive_update",
      timestamp: new Date().toISOString(),
      payload: {
        company_uuid: company.id, // UNIFIED UUID - same across all platforms
        title: update.title,
        tag: update.tag || "milestone",
        content: update.content,
        priority: update.priority || "medium",
        platform_update_id: update.id,
        created_at: update.created_at,
        image_url: update.image_url || null,
      },
    };

    console.log(`Sending update to AbiVC for company ${company.name}:`, {
      update_id: update.id,
      company_uuid: company.id,
      tag: update.tag,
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
      action: "send_update",
      direction: "outbound",
      status: response.ok ? "success" : "error",
      request_data: outboundPayload,
      response_data: responseData,
      error_message: response.ok ? null : `HTTP ${response.status}: ${responseText}`,
    });

    if (response.ok && responseData.success) {
      // Update the updates table with sync info
      await supabaseAdmin
        .from("updates")
        .update({
          external_update_id: responseData.update_id,
          synced_at: new Date().toISOString(),
          sync_error: null,
        })
        .eq("id", update_id);

      return new Response(
        JSON.stringify({ 
          success: true, 
          external_update_id: responseData.update_id,
          synced_at: new Date().toISOString(),
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } else {
      // Record the sync error
      const errorMessage = responseData.error || `HTTP ${response.status}`;
      await supabaseAdmin
        .from("updates")
        .update({
          sync_error: errorMessage,
        })
        .eq("id", update_id);

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: errorMessage,
          details: responseData,
        }),
        { status: response.status >= 400 ? response.status : 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
  } catch (error) {
    console.error("Error in send-external-update:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
