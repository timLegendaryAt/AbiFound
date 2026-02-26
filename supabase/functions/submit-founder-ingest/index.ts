import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const ABICORE_API_URL = 'https://rgcsgcljvvfqgnfypelx.supabase.co/functions/v1/abi-platform-api';

const LAYOUT_TYPES = ['screen', 'hang_screen', 'exit_screen', 'logo_upload'];

interface ElementInfo {
  id: string;
  type: string;
  title: string;
}

interface RequestBody {
  form_id: string;
  responses: Record<string, string | string[]>;
  elements: ElementInfo[];
  company_id?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    // Authenticate the calling user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = userData.user.id;

    // Parse request body
    const body: RequestBody = await req.json();
    const { form_id, responses, elements, company_id } = body;

    if (!form_id || !responses || !elements) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required fields: form_id, responses, elements' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify user belongs to the specified company
    const { data: profile } = await supabase
      .from('profiles')
      .select('company_id')
      .eq('user_id', userId)
      .single();

    if (!profile || (company_id && profile.company_id !== company_id)) {
      return new Response(
        JSON.stringify({ success: false, error: 'Company mismatch' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const effectiveCompanyId = company_id || profile.company_id;

    // Filter to data elements only, upsert into user_external_data
    const dataElements = elements.filter(el => !LAYOUT_TYPES.includes(el.type));
    const upsertRows = dataElements
      .filter(el => responses[el.id] !== undefined && responses[el.id] !== '')
      .map(el => ({
        user_id: userId,
        company_id: effectiveCompanyId,
        source: 'founder_ingest',
        data_type: 'initial_submission',
        field_label: el.title,
        field_value: responses[el.id],
        stage_name: 'onboarding',
        synced_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));

    if (upsertRows.length > 0) {
      // Delete existing rows for this company/source/data_type/stage to simulate upsert
      await supabase
        .from('user_external_data')
        .delete()
        .eq('user_id', userId)
        .eq('company_id', effectiveCompanyId)
        .eq('source', 'founder_ingest')
        .eq('data_type', 'initial_submission')
        .eq('stage_name', 'onboarding');

      const { error: insertError } = await supabase
        .from('user_external_data')
        .insert(upsertRows);

      if (insertError) {
        console.error('Error inserting user_external_data:', insertError);
      }
    }

    // Get company name for AbiCore payload
    let companyName = 'Unknown';
    if (effectiveCompanyId) {
      const { data: company } = await supabase
        .from('companies')
        .select('name')
        .eq('id', effectiveCompanyId)
        .single();
      if (company) companyName = company.name;
    }

    // Fetch AbiVC intake data for this company
    const { data: abivcData } = await supabase
      .from('user_external_data')
      .select('field_label, field_value, stage_name')
      .eq('company_id', effectiveCompanyId)
      .eq('source', 'abivc');

    const abivcIntakeFields = (abivcData || []).map(row => ({
      field_label: row.field_label,
      value: row.field_value,
      stage_name: row.stage_name,
    }));

    // Fetch revision pool items
    const { data: poolItems } = await supabase
      .from('revision_pool_items')
      .select('*')
      .eq('company_id', effectiveCompanyId);

    const poolSubmissions = (poolItems || []).map((item: any) => ({
      field_label: `${item.domain}/${item.l2_field_key}`,
      response_value: item.content,
      stage_name: 'revision_pool',
    }));

    // Build unified intake_submissions array
    const founderSubmissions = dataElements
      .filter(el => responses[el.id] !== undefined && responses[el.id] !== '')
      .map(el => ({
        field_label: el.title,
        response_value: responses[el.id],
        stage_name: 'founder_onboarding',
      }));

    const abivcSubmissions = abivcIntakeFields.map(f => ({
      field_label: f.field_label,
      response_value: f.value,
      stage_name: f.stage_name,
    }));

    const abicorePayload = {
      company_uuid: effectiveCompanyId,
      company_data: {
        name: companyName,
        intake_submissions: [...founderSubmissions, ...abivcSubmissions, ...poolSubmissions],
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
      console.warn(abicoreError);
    }

    // Clear consumed pool items after successful sync
    if (abicoreSuccess && poolItems && poolItems.length > 0) {
      const poolIds = poolItems.map((item: any) => item.id);
      await supabase.from('revision_pool_items').delete().in('id', poolIds);
    }

    // Log the AbiCore sync operation
    await supabase.from('platform_sync_log').insert({
      direction: 'outbound',
      action: 'submit-founder-ingest',
      status: abicoreSuccess ? 'success' : 'error',
      request_data: { action: 'sync_company', payload: abicorePayload },
      response_data: abicoreResponseData as Record<string, unknown> | null,
      error_message: abicoreError,
    });

    // === Share Link Sync to AbiVC ===
    let shareLinksSynced = false;
    try {
      // Check for existing AbiVC share links
      const { data: existingLinks } = await supabase
        .from('share_links')
        .select('*')
        .eq('company_id', effectiveCompanyId)
        .eq('source', 'abivc');

      const existingByType: Record<string, { token: string }> = {};
      (existingLinks || []).forEach((link: { page_type: string; token: string }) => {
        existingByType[link.page_type] = { token: link.token };
      });

      const pageTypes = ['dashboard', 'report', 'deck'] as const;
      const baseUrl = 'https://dashboard.abifound.com';
      const tokenUrls: Record<string, string> = {};

      for (const pageType of pageTypes) {
        if (!existingByType[pageType]) {
          // Generate a 16-char random token
          const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
          let newToken = '';
          for (let i = 0; i < 16; i++) {
            newToken += chars.charAt(Math.floor(Math.random() * chars.length));
          }

          const { error: insertErr } = await supabase
            .from('share_links')
            .insert({
              company_id: effectiveCompanyId,
              created_by: userId,
              token: newToken,
              page_type: pageType,
              name: 'AbiVC Access',
              visit_limit: null,
              expires_at: null,
              is_active: true,
              source: 'abivc',
            });

          if (insertErr) {
            console.error(`Error creating AbiVC share link for ${pageType}:`, insertErr);
          } else {
            tokenUrls[pageType] = `${baseUrl}/view/${pageType}?token=${newToken}`;
          }
        } else {
          tokenUrls[pageType] = `${baseUrl}/view/${pageType}?token=${existingByType[pageType].token}`;
        }
      }

      // Fetch AbiVC API endpoint
      const { data: setting } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'abifound_api_endpoint')
        .single();

      const platformSecret = Deno.env.get('ABIFOUND_API_SECRET');

      if (setting?.value && platformSecret && Object.keys(tokenUrls).length > 0) {
        const outboundPayload = {
          action: 'update_share_links',
          timestamp: new Date().toISOString(),
          payload: {
            company_uuid: effectiveCompanyId,
            share_urls: tokenUrls,
          },
        };

        console.log(`Syncing share links to AbiVC for company ${effectiveCompanyId}:`, tokenUrls);

        const syncResponse = await fetch(setting.value, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-platform-secret': platformSecret,
          },
          body: JSON.stringify(outboundPayload),
        });

        const syncResponseText = await syncResponse.text();
        let syncResponseData;
        try {
          syncResponseData = JSON.parse(syncResponseText);
        } catch {
          syncResponseData = { raw: syncResponseText };
        }

        await supabase.from('platform_sync_log').insert({
          action: 'update_share_links',
          direction: 'outbound',
          status: syncResponse.ok ? 'success' : 'error',
          request_data: outboundPayload,
          response_data: syncResponseData,
          error_message: syncResponse.ok ? null : `HTTP ${syncResponse.status}: ${syncResponseText}`,
        });

        shareLinksSynced = syncResponse.ok;
      } else {
        console.warn('AbiVC share link sync skipped: missing endpoint or secret');
      }
    } catch (shareLinkError) {
      console.error('Share link sync error:', shareLinkError);
      // Don't fail the whole request if share link sync fails
    }

    return new Response(
      JSON.stringify({
        success: true,
        stored_fields: upsertRows.length,
        abicore_forwarded: abicoreSuccess,
        share_links_synced: shareLinksSynced,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('submit-founder-ingest error:', errorMessage);

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
