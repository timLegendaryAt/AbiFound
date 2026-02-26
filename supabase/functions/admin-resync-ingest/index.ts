import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const ABICORE_API_URL = 'https://rgcsgcljvvfqgnfypelx.supabase.co/functions/v1/abi-platform-api';
const LAYOUT_TYPES = ['screen', 'hang_screen', 'exit_screen', 'logo_upload'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    // Authenticate caller
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Check admin role
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id)
      .eq('role', 'admin')
      .maybeSingle();

    if (!roleData) {
      return new Response(JSON.stringify({ success: false, error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { company_id } = await req.json();
    if (!company_id) {
      return new Response(JSON.stringify({ success: false, error: 'company_id required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Get company name
    const { data: company } = await supabase
      .from('companies')
      .select('name')
      .eq('id', company_id)
      .single();

    const companyName = company?.name || 'Unknown';

    // --- Founder form data ---
    // Get latest form submission for this company
    const { data: submissions } = await supabase
      .from('form_submissions')
      .select('id, form_id, responses')
      .eq('company_id', company_id)
      .order('submitted_at', { ascending: false })
      .limit(1);

    let founderSubmissions: { field_label: string; response_value: unknown; stage_name: string }[] = [];

    if (submissions && submissions.length > 0) {
      const submission = submissions[0];
      const responses = submission.responses as Record<string, unknown>;

      // Get form elements to resolve titles
      const { data: elements } = await supabase
        .from('form_elements')
        .select('id, type, title')
        .eq('form_id', submission.form_id);

      if (elements) {
        const dataElements = elements.filter(el => !LAYOUT_TYPES.includes(el.type));
        founderSubmissions = dataElements
          .filter(el => responses[el.id] !== undefined && responses[el.id] !== '')
          .map(el => ({
            field_label: el.title,
            response_value: responses[el.id],
            stage_name: 'founder_onboarding',
          }));
      }
    }

    // --- AbiVC intake data ---
    const { data: abivcData } = await supabase
      .from('user_external_data')
      .select('field_label, field_value, stage_name')
      .eq('company_id', company_id)
      .eq('source', 'abivc');

    const abivcSubmissions = (abivcData || []).map(row => ({
      field_label: row.field_label,
      response_value: row.field_value,
      stage_name: row.stage_name || 'Web Form',
    }));

    // --- Also include founder_ingest data from user_external_data ---
    const { data: founderExternalData } = await supabase
      .from('user_external_data')
      .select('field_label, field_value, stage_name')
      .eq('company_id', company_id)
      .eq('source', 'founder_ingest');

    const founderExternalSubmissions = (founderExternalData || []).map(row => ({
      field_label: row.field_label,
      response_value: row.field_value,
      stage_name: row.stage_name || 'founder_onboarding',
    }));

    // Fetch revision pool items
    const { data: poolItems } = await supabase
      .from('revision_pool_items')
      .select('*')
      .eq('company_id', company_id);

    const poolSubmissions = (poolItems || []).map((item: any) => ({
      field_label: `${item.domain}/${item.l2_field_key}`,
      response_value: item.content,
      stage_name: 'revision_pool',
    }));

    // Build unified payload — prefer form_submissions data, fall back to user_external_data
    const allSubmissions = [
      ...(founderSubmissions.length > 0 ? founderSubmissions : founderExternalSubmissions),
      ...abivcSubmissions,
      ...poolSubmissions,
    ];

    const abicorePayload = {
      company_uuid: company_id,
      company_data: {
        name: companyName,
        intake_submissions: allSubmissions,
      },
    };

    // Forward to AbiCore
    const abicoreSecret = Deno.env.get('ABICORE_API_SECRET');
    let abicoreSuccess = false;
    let abicoreResponseData: unknown = null;
    let abicoreError: string | null = null;

    if (abicoreSecret) {
      try {
        const response = await fetch(ABICORE_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-platform-secret': abicoreSecret,
          },
          body: JSON.stringify({
            action: 'sync_company',
            payload: abicorePayload,
          }),
        });

        abicoreResponseData = await response.json();
        abicoreSuccess = response.ok;
        if (!response.ok) {
          abicoreError = `HTTP ${response.status}`;
        }
      } catch (err) {
        abicoreError = err instanceof Error ? err.message : 'Unknown error';
        console.error('AbiCore forward error:', abicoreError);
      }
    } else {
      abicoreError = 'ABICORE_API_SECRET not configured';
    }

    // Clear consumed pool items after successful sync
    if (abicoreSuccess && poolItems && poolItems.length > 0) {
      const poolIds = poolItems.map((item: any) => item.id);
      await supabase.from('revision_pool_items').delete().in('id', poolIds);
    }

    // Log sync
    await supabase.from('platform_sync_log').insert({
      direction: 'outbound',
      action: 'admin-resync-ingest',
      status: abicoreSuccess ? 'success' : 'error',
      request_data: { action: 'sync_company', payload: abicorePayload } as Record<string, unknown>,
      response_data: abicoreResponseData as Record<string, unknown> | null,
      error_message: abicoreError,
    });

    return new Response(JSON.stringify({
      success: true,
      company_name: companyName,
      founder_fields: founderSubmissions.length || founderExternalSubmissions.length,
      abivc_fields: abivcSubmissions.length,
      total_fields: allSubmissions.length,
      abicore_forwarded: abicoreSuccess,
      abicore_error: abicoreError,
    }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('admin-resync-ingest error:', errorMessage);
    return new Response(JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
