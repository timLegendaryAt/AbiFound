import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SyncTokensRequest {
  company_id: string;
}

type SharePageType = 'dashboard' | 'report' | 'deck';

function generateToken(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let token = '';
  for (let i = 0; i < 16; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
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
    const { company_id } = await req.json() as SyncTokensRequest;

    if (!company_id) {
      return new Response(
        JSON.stringify({ success: false, error: "company_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch the company
    const { data: company, error: companyError } = await supabaseAdmin
      .from("companies")
      .select("id, name")
      .eq("id", company_id)
      .single();

    if (companyError || !company) {
      return new Response(
        JSON.stringify({ success: false, error: "Company not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check for existing AbiVC tokens for this company
    const { data: existingTokens } = await supabaseAdmin
      .from("share_links")
      .select("*")
      .eq("company_id", company_id)
      .eq("source", "abivc");

    interface ShareLinkToken {
      id: string;
      token: string;
      page_type: string;
      company_id: string;
    }

    const existingTokensByType: Record<string, ShareLinkToken[]> = {};
    (existingTokens || []).forEach((token: ShareLinkToken) => {
      if (!existingTokensByType[token.page_type]) {
        existingTokensByType[token.page_type] = [];
      }
      existingTokensByType[token.page_type].push(token);
    });

    // Create AbiVC tokens for each page type if they don't exist
    const pageTypes: SharePageType[] = ['dashboard', 'report', 'deck'];
    const createdTokens: Record<string, string> = {};
    const tokenUrls: Record<string, string> = {};
    const baseUrl = 'https://dashboard.abifound.com';

    for (const pageType of pageTypes) {
      if (!existingTokensByType[pageType] || existingTokensByType[pageType].length === 0) {
        // Create a new AbiVC token for this page type
        const token = generateToken();
        
        const { error: insertError } = await supabaseAdmin
          .from("share_links")
          .insert({
            company_id: company_id,
            created_by: user.id,
            token: token,
            page_type: pageType,
            name: "AbiVC Access",
            visit_limit: null, // Unlimited
            expires_at: null, // Never expires
            is_active: true,
            source: "abivc",
          });

        if (insertError) {
          console.error(`Error creating AbiVC token for ${pageType}:`, insertError);
        } else {
          createdTokens[pageType] = token;
          tokenUrls[pageType] = `${baseUrl}/view/${pageType}?token=${token}`;
        }
      } else {
        // Use existing token
        const existingToken = existingTokensByType[pageType][0];
        tokenUrls[pageType] = `${baseUrl}/view/${pageType}?token=${existingToken.token}`;
      }
    }

    // Fetch the AbiVC API endpoint from app_settings
    const { data: setting } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", "abifound_api_endpoint")
      .single();

    // If AbiVC endpoint is configured, sync the tokens
    if (setting?.value && platformSecret) {
      const outboundPayload = {
        action: "update_share_links",
        timestamp: new Date().toISOString(),
        payload: {
          company_uuid: company.id,
          share_urls: tokenUrls,
        },
      };

      console.log(`Syncing share links to AbiVC for company ${company.name}:`, tokenUrls);

      try {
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
          action: "update_share_links",
          direction: "outbound",
          status: response.ok ? "success" : "error",
          request_data: outboundPayload,
          response_data: responseData,
          error_message: response.ok ? null : `HTTP ${response.status}: ${responseText}`,
        });
      } catch (syncError) {
        console.error("Error syncing to AbiVC:", syncError);
        // Don't fail the whole request if sync fails
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "AbiVC tokens created/verified",
        tokens_created: Object.keys(createdTokens).length,
        token_urls: tokenUrls,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in sync-abivc-tokens:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
