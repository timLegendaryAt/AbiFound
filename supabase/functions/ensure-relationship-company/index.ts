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
    // Verify the caller is authenticated
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify caller with anon client
    const anonClient = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const {
      data: { user },
      error: authError,
    } = await anonClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { relationship_id, company_name, website } = await req.json();

    if (!relationship_id || !company_name) {
      return new Response(
        JSON.stringify({ error: "relationship_id and company_name are required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Use service role to bypass RLS for companies table
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Verify the relationship belongs to the caller
    const { data: rel, error: relError } = await adminClient
      .from("user_relationships")
      .select("id, user_id, company_id")
      .eq("id", relationship_id)
      .single();

    if (relError || !rel) {
      return new Response(JSON.stringify({ error: "Relationship not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (rel.user_id !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // If already linked, return existing company_id
    if (rel.company_id) {
      return new Response(
        JSON.stringify({ company_id: rel.company_id, created: false }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Check if a company with this name already exists
    const { data: existingCompany } = await adminClient
      .from("companies")
      .select("id")
      .ilike("name", company_name)
      .limit(1)
      .maybeSingle();

    let companyId: string;
    let created = false;

    if (existingCompany) {
      companyId = existingCompany.id;
    } else {
      // Create new company
      const { data: newCompany, error: insertError } = await adminClient
        .from("companies")
        .insert({
          name: company_name,
          source: "relationship",
          website: website || null,
        })
        .select("id")
        .single();

      if (insertError || !newCompany) {
        console.error("Error creating company:", insertError);
        return new Response(
          JSON.stringify({ error: "Failed to create company record" }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      companyId = newCompany.id;
      created = true;
    }

    // Link company to relationship
    const { error: updateError } = await adminClient
      .from("user_relationships")
      .update({ company_id: companyId })
      .eq("id", relationship_id);

    if (updateError) {
      console.error("Error linking company:", updateError);
      return new Response(
        JSON.stringify({ error: "Failed to link company to relationship" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({ company_id: companyId, created }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
