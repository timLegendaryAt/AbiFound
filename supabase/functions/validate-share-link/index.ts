import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ShareLink {
  id: string;
  company_id: string;
  token: string;
  page_type: 'canvas' | 'report' | 'deck';
  visit_limit: number | null;
  visit_count: number;
  expires_at: string | null;
  is_active: boolean;
}

interface Company {
  id: string;
  name: string;
  logo_light_url: string | null;
  logo_dark_url: string | null;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const pageType = url.searchParams.get('pageType');
    const token = url.searchParams.get('token');

    if (!pageType) {
      return new Response(
        JSON.stringify({ valid: false, reason: 'Page type is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const validPageTypes = ['dashboard', 'report', 'deck'];
    if (!validPageTypes.includes(pageType)) {
      return new Response(
        JSON.stringify({ valid: false, reason: 'Invalid page type' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!token) {
      return new Response(
        JSON.stringify({ valid: false, reason: 'Token is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Fetch the share link
    const { data: shareLink, error: linkError } = await supabase
      .from('share_links')
      .select('*')
      .eq('token', token)
      .single();

    if (linkError || !shareLink) {
      return new Response(
        JSON.stringify({ valid: false, reason: 'Link not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const link = shareLink as ShareLink;

    // Verify page type matches
    if (link.page_type !== pageType) {
      return new Response(
        JSON.stringify({ valid: false, reason: 'Page type mismatch' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if link is active
    if (!link.is_active) {
      return new Response(
        JSON.stringify({ valid: false, reason: 'Link is disabled' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if link is expired
    if (link.expires_at && new Date(link.expires_at) < new Date()) {
      return new Response(
        JSON.stringify({ valid: false, reason: 'Link has expired' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check visit limit
    if (link.visit_limit !== null && link.visit_count >= link.visit_limit) {
      return new Response(
        JSON.stringify({ valid: false, reason: 'Visit limit reached' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Increment visit count
    await supabase
      .from('share_links')
      .update({ visit_count: link.visit_count + 1 })
      .eq('id', link.id);

    // Fetch company info
    const { data: company, error: companyError } = await supabase
      .from('companies')
      .select('id, name, logo_light_url, logo_dark_url')
      .eq('id', link.company_id)
      .single();

    if (companyError || !company) {
      return new Response(
        JSON.stringify({ valid: false, reason: 'Company not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const companyData = company as Company;

    return new Response(
      JSON.stringify({
        valid: true,
        pageType: link.page_type,
        companyId: link.company_id,
        companyName: companyData.name,
        logoLightUrl: companyData.logo_light_url,
        logoDarkUrl: companyData.logo_dark_url,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error validating share link:', error);
    return new Response(
      JSON.stringify({ valid: false, reason: 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
