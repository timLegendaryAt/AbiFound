import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    // Validate auth header (user JWT)
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const anonClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await anonClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { message_id, channel_id, company_id, content, sender_name, sender_email, sender_avatar_url } = body;

    if (!message_id || !channel_id || !company_id) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 1. Look up firm_channel for external_channel_id, external_company_uuid, and name/org
    const { data: firmChannel } = await supabase
      .from('firm_channels')
      .select('id, external_channel_id, external_company_uuid, name, organization_id')
      .eq('id', channel_id)
      .maybeSingle();

    // 2. Get AbiVC endpoint from app_settings
    const { data: endpointSetting } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'abifound_api_endpoint')
      .maybeSingle();

    const abivcEndpoint = endpointSetting?.value;

    if (!abivcEndpoint) {
      console.log('AbiVC endpoint not configured — skipping forward');
      return new Response(JSON.stringify({ success: true, forwarded: false, reason: 'not configured' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const abifoundSecret = Deno.env.get('ABIFOUND_API_SECRET');
    if (!abifoundSecret) {
      console.error('ABIFOUND_API_SECRET not configured');
      return new Response(JSON.stringify({ success: false, error: 'Secret not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 3. Strip HTML from content for plain text
    const plainContent = (content || '').replace(/<[^>]*>/g, '');

    // 4. Resolve the correct AbiVC company UUID for routing
    // Priority: external_company_uuid on channel > pipeline_company_uuid from diligence plan
    let abivcCompanyUuid = (firmChannel as any)?.external_company_uuid || null;

    if (!abivcCompanyUuid && firmChannel) {
      // Fallback: look up pipeline_company_uuid from the diligence plan linked to this firm
      const { data: linkedPlan } = await supabase
        .from('diligence_plans')
        .select('pipeline_company_uuid')
        .eq('company_id', firmChannel.organization_id)
        .eq('firm_name', firmChannel.name)
        .not('pipeline_company_uuid', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (linkedPlan?.pipeline_company_uuid) {
        abivcCompanyUuid = linkedPlan.pipeline_company_uuid;
        console.log('Resolved AbiVC company UUID from diligence plan pipeline_company_uuid:', abivcCompanyUuid);

        // Backfill the channel so future messages don't need this lookup
        await supabase
          .from('firm_channels')
          .update({ external_company_uuid: abivcCompanyUuid })
          .eq('id', channel_id);
      }
    }

    if (!abivcCompanyUuid) {
      console.warn('No AbiVC routing UUID resolved for channel:', channel_id, '— skipping forward');
      return new Response(JSON.stringify({ success: false, error: 'No AbiVC routing UUID available' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const abivcPayload = {
      action: 'receive_message',
      payload: {
        company_uuid: abivcCompanyUuid,
        channel_uuid: firmChannel?.external_channel_id || undefined,
        sender_name: sender_name || 'Founder',
        sender_email: sender_email || '',
        sender_avatar_url: sender_avatar_url || undefined,
        content: plainContent,
        platform_message_id: message_id,
        sent_at: new Date().toISOString(),
      },
    };

    console.log('Forwarding message to AbiVC:', { company_uuid: abivcCompanyUuid, channel_uuid: firmChannel?.external_channel_id });

    const abivcResponse = await fetch(abivcEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-platform-secret': abifoundSecret,
      },
      body: JSON.stringify(abivcPayload),
    });

    const abivcResult = await abivcResponse.json().catch(() => ({}));
    console.log('AbiVC response:', abivcResponse.status, abivcResult);

    // 5. If AbiVC returned a channel_id, store it on firm_channels if not already set
    if (abivcResult?.channel_id && firmChannel && !firmChannel.external_channel_id) {
      await supabase
        .from('firm_channels')
        .update({ external_channel_id: abivcResult.channel_id })
        .eq('id', channel_id);
      console.log('Stored AbiVC channel_id on firm_channel:', abivcResult.channel_id);
    }

    // 6. Log to platform_sync_log (service role bypasses RLS)
    await supabase.from('platform_sync_log').insert({
      direction: 'outbound',
      action: 'send_firm_message',
      status: abivcResponse.ok ? 'success' : 'error',
      request_data: abivcPayload,
      response_data: abivcResult,
      error_message: abivcResponse.ok ? null : `HTTP ${abivcResponse.status}`,
    });

    return new Response(JSON.stringify({ success: true, forwarded: true, abivc_status: abivcResponse.status }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('send-firm-message-to-abivc error:', err);
    return new Response(JSON.stringify({ success: false, error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
