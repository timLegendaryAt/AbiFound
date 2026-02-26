import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const token = url.searchParams.get('token');

    if (!token) {
      return new Response(
        JSON.stringify({ error: 'Token is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Validate share link token
    const { data: shareLink, error: linkError } = await supabase
      .from('share_links')
      .select('*')
      .eq('token', token)
      .single();

    if (linkError || !shareLink) {
      return new Response(
        JSON.stringify({ error: 'Link not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate: active, not expired, within visit limit
    if (!shareLink.is_active) {
      return new Response(
        JSON.stringify({ error: 'Link is disabled' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (shareLink.expires_at && new Date(shareLink.expires_at) < new Date()) {
      return new Response(
        JSON.stringify({ error: 'Link has expired' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (shareLink.visit_limit !== null && shareLink.visit_count >= shareLink.visit_limit) {
      return new Response(
        JSON.stringify({ error: 'Visit limit reached' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const companyId = shareLink.company_id;

    // Fetch all three datasets in parallel using service role (bypasses RLS)
    const [companyDataResult, schemaResult, settingsResult, deckLinkResult] = await Promise.all([
      supabase
        .from('ssot_company_data')
        .select('*')
        .eq('company_id', companyId)
        .order('domain')
        .order('field_key'),
      supabase
        .from('ssot_schema')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('canvas_datapoint_settings')
        .select('*')
        .order('sort_order')
        .order('domain'),
      supabase
        .from('share_links')
        .select('token')
        .eq('company_id', companyId)
        .eq('page_type', 'deck')
        .eq('is_active', true)
        .limit(1)
        .maybeSingle(),
    ]);

    if (companyDataResult.error) {
      console.error('Error fetching company data:', companyDataResult.error);
      throw companyDataResult.error;
    }
    if (schemaResult.error) {
      console.error('Error fetching schema:', schemaResult.error);
      throw schemaResult.error;
    }
    if (settingsResult.error) {
      console.error('Error fetching settings:', settingsResult.error);
      throw settingsResult.error;
    }

    return new Response(
      JSON.stringify({
        companyData: companyDataResult.data || [],
        schema: schemaResult.data || null,
        datapointSettings: settingsResult.data || [],
        deckShareToken: deckLinkResult.data?.token || null,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in public-report-data:', error);
    return new Response(
      JSON.stringify({ error: 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
