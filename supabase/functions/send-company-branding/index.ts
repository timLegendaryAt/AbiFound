import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SendBrandingRequest {
  company_id: string;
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
    const { company_id } = await req.json() as SendBrandingRequest;

    if (!company_id) {
      return new Response(
        JSON.stringify({ success: false, error: "company_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch the company
    const { data: company, error: companyError } = await supabaseAdmin
      .from("companies")
      .select("id, name, logo_light_url, logo_dark_url")
      .eq("id", company_id)
      .single();

    if (companyError || !company) {
      return new Response(
        JSON.stringify({ success: false, error: "Company not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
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
        JSON.stringify({ 
          success: true, 
          skipped: true, 
          reason: "AbiVC API endpoint not configured" 
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!platformSecret) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          skipped: true, 
          reason: "Platform secret not configured" 
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build the payload for AbiVC
    const outboundPayload = {
      action: "update_company_branding",
      timestamp: new Date().toISOString(),
      payload: {
        company_uuid: company.id,
        logo_light_url: company.logo_light_url || null,
        logo_dark_url: company.logo_dark_url || null,
      },
    };

    console.log(`Sending branding update to AbiVC for company ${company.name}:`, {
      company_uuid: company.id,
      has_light_logo: !!company.logo_light_url,
      has_dark_logo: !!company.logo_dark_url,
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
      action: "update_company_branding",
      direction: "outbound",
      status: response.ok ? "success" : "error",
      request_data: outboundPayload,
      response_data: responseData,
      error_message: response.ok ? null : `HTTP ${response.status}: ${responseText}`,
    });

    if (response.ok && responseData.success) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Branding synced to AbiVC",
          synced_at: new Date().toISOString(),
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } else {
      const errorMessage = responseData.error || `HTTP ${response.status}`;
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
    console.error("Error in send-company-branding:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
