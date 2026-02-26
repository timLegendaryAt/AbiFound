import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const ABIVC_API_URL = 'https://tetsfoujvgsiierfqgjh.supabase.co/functions/v1/abi-platform-api';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    // Authenticate user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !userData?.user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = userData.user.id;

    const { relationship_name, selected_slot, duration_minutes } = await req.json();

    if (!relationship_name || !selected_slot) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get user's company
    const { data: profile } = await supabase
      .from('profiles')
      .select('company_id')
      .eq('user_id', userId)
      .single();

    if (!profile?.company_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'User has no company' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const abifoundSecret = Deno.env.get('ABIFOUND_API_SECRET');
    if (!abifoundSecret) {
      throw new Error('ABIFOUND_API_SECRET not configured');
    }

    const proposalId = crypto.randomUUID();
    const title = `Meeting with ${relationship_name}`;
    const message = `A founder would like to schedule a meeting with you.\nBest available time: ${selected_slot.label}\nDuration: ${duration_minutes || 30} min.`;

    // Send to AbiVC
    const abivcResponse = await fetch(ABIVC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-platform-secret': abifoundSecret,
      },
      body: JSON.stringify({
        action: 'send_meeting_proposal',
        payload: {
          company_uuid: profile.company_id,
          proposal_id: proposalId,
          title,
          message,
          selected_slot,
          duration_minutes: duration_minutes || 30,
        },
      }),
    });

    const abivcData = await abivcResponse.json();

    // Log the sync
    await supabase.from('platform_sync_log').insert({
      direction: 'outbound',
      action: 'send_meeting_proposal',
      status: abivcResponse.ok ? 'success' : 'error',
      request_data: { proposal_id: proposalId, relationship_name, selected_slot },
      response_data: abivcData,
      error_message: abivcResponse.ok ? null : `HTTP ${abivcResponse.status}`,
    });

    if (!abivcResponse.ok) {
      throw new Error(`AbiVC returned HTTP ${abivcResponse.status}`);
    }

    return new Response(
      JSON.stringify({ success: true, proposal_id: proposalId, abivc_response: abivcData }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error in send-outbound-meeting:', errorMessage);

    await supabase.from('platform_sync_log').insert({
      direction: 'outbound',
      action: 'send_meeting_proposal',
      status: 'error',
      error_message: errorMessage,
    });

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
