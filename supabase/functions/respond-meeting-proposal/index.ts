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
    const { data: claimsData, error: claimsError } = await supabase.auth.getUser(token);
    if (claimsError || !claimsData?.user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.user.id;

    const { proposal_id, response: meetingResponse, original_payload } = await req.json();

    if (!proposal_id || !meetingResponse) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing proposal_id or response' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (meetingResponse !== 'approve' && meetingResponse !== 'reject') {
      return new Response(
        JSON.stringify({ success: false, error: 'Response must be "approve" or "reject"' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const abifoundSecret = Deno.env.get('ABIFOUND_API_SECRET');
    if (!abifoundSecret) {
      throw new Error('ABIFOUND_API_SECRET not configured');
    }

    // Send response back to AbiVC
    const abivcResponse = await fetch(ABIVC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-platform-secret': abifoundSecret,
      },
      body: JSON.stringify({
        action: 'respond_meeting_proposal',
        payload: {
          proposal_id,
          response: meetingResponse,
        },
      }),
    });

    const abivcData = await abivcResponse.json();

    // Log the sync
    await supabase.from('platform_sync_log').insert({
      direction: 'outbound',
      action: 'respond_meeting_proposal',
      status: abivcResponse.ok ? 'success' : 'error',
      request_data: { proposal_id, response: meetingResponse },
      response_data: abivcData,
      error_message: abivcResponse.ok ? null : `HTTP ${abivcResponse.status}`,
    });

    // Only create calendar event if AbiVC confirms both sides approved
    const meetingConfirmed = abivcData?.confirmed === true || abivcData?.status === 'confirmed';

    if (meetingResponse === 'approve' && meetingConfirmed && original_payload) {
      const selectedSlot = original_payload.selected_slot as { start_at?: string; end_at?: string } | undefined;
      const title = (original_payload.title as string) || 'Meeting';

      if (selectedSlot?.start_at && selectedSlot?.end_at) {
        // Get user's company
        const { data: profile } = await supabase
          .from('profiles')
          .select('company_id')
          .eq('user_id', userId)
          .single();

        if (profile?.company_id) {
          const { error: eventError } = await supabase.from('calendar_events').insert({
            company_id: profile.company_id,
            created_by: userId,
            title,
            event_type: 'private',
            start_at: selectedSlot.start_at,
            end_at: selectedSlot.end_at,
            notes: `Meeting approved via AbiVC (proposal: ${proposal_id})`,
            attendees: [],
          });

          if (eventError) {
            console.error('Failed to create calendar event:', eventError.message);
          }
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, abivc_response: abivcData }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error in respond-meeting-proposal:', errorMessage);

    await supabase.from('platform_sync_log').insert({
      direction: 'outbound',
      action: 'respond_meeting_proposal',
      status: 'error',
      error_message: errorMessage,
    });

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
