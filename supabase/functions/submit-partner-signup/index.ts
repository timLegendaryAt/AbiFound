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
    const { submission_id, form_id, responses, form_elements } = await req.json();

    if (!submission_id || !form_id || !responses) {
      return new Response(
        JSON.stringify({ error: "submission_id, form_id, and responses are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Extract company info from responses using element metadata
    let companyName: string | null = null;
    let website: string | null = null;
    let industry: string | null = null;
    let contactEmail: string | null = null;

    if (form_elements && Array.isArray(form_elements)) {
      for (const el of form_elements) {
        const val = responses[el.id];
        if (!val || typeof val !== "string") continue;

        if (el.type === "business_name") {
          companyName = val;
        } else if (el.type === "website") {
          website = val;
        } else if (el.type === "email") {
          contactEmail = val;
        } else if (
          el.title &&
          typeof el.title === "string" &&
          el.title.toLowerCase().includes("industry")
        ) {
          industry = val;
        }
      }
    }

    // Fallback: try to find company name from title-based matching
    if (!companyName && form_elements && Array.isArray(form_elements)) {
      for (const el of form_elements) {
        const val = responses[el.id];
        if (!val || typeof val !== "string") continue;
        if (
          el.title &&
          typeof el.title === "string" &&
          (el.title.toLowerCase().includes("company") || el.title.toLowerCase().includes("business"))
        ) {
          companyName = val;
          break;
        }
      }
    }

    if (!companyName) {
      return new Response(
        JSON.stringify({ error: "Could not determine company name from form responses" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Create company record tagged as partner
    const { data: newCompany, error: insertError } = await adminClient
      .from("companies")
      .insert({
        name: companyName,
        tag: "partner",
        source: "partnership_form",
        website: website || null,
        industry: industry || null,
      })
      .select("id")
      .single();

    if (insertError || !newCompany) {
      console.error("Error creating partner company:", insertError);
      return new Response(
        JSON.stringify({ error: "Failed to create partner company" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Link submission to the new company
    await adminClient
      .from("form_submissions")
      .update({ company_id: newCompany.id })
      .eq("id", submission_id);

    return new Response(
      JSON.stringify({ company_id: newCompany.id }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
