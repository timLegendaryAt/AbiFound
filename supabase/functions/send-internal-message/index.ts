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
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const {
      company_id,
      recipient_name,
      subject,
      message,
      expects_response,
      workflow_run_id,
    } = await req.json();

    if (!company_id || !recipient_name) {
      return new Response(JSON.stringify({ error: 'company_id and recipient_name are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Resolve recipient by name against profiles in the same company
    const { data: recipientProfile, error: profileErr } = await supabase
      .from('profiles')
      .select('user_id, full_name, email')
      .eq('company_id', company_id)
      .ilike('full_name', `%${recipient_name}%`)
      .limit(1)
      .maybeSingle();

    if (profileErr || !recipientProfile) {
      console.error('Could not resolve recipient:', recipient_name, profileErr);
      return new Response(JSON.stringify({
        delivered: false,
        error: `Could not find team member "${recipient_name}" in company`,
      }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const messageContent = message || `You have a new message: ${subject || 'No subject'}`;

    // 1. Create a notification so the recipient sees it in the bell icon
    const { error: notifErr } = await supabase.from('notifications').insert({
      user_id: recipientProfile.user_id,
      title: subject || 'Message from Abi',
      content: messageContent,
      type: 'workflow_message',
      reference_type: workflow_run_id ? 'workflow_run' : null,
      reference_id: workflow_run_id || null,
    });

    if (notifErr) {
      console.error('Failed to create notification:', notifErr);
    }

    // 2. If expects_response, also create an approval_request so they get actionable UI
    if (expects_response) {
      const { error: approvalErr } = await supabase.from('approval_requests').insert({
        company_id,
        assigned_to: recipientProfile.user_id,
        title: subject || 'Message from Abi',
        description: messageContent,
        source: 'workflow_message',
        source_reference_id: workflow_run_id || null,
        original_payload: {
          recipient_name,
          subject,
          message,
          expects_response,
        },
      });

      if (approvalErr) {
        console.error('Failed to create approval request:', approvalErr);
      }
    }

    console.log(`Internal message delivered to ${recipientProfile.full_name} (${recipientProfile.email}), expects_response: ${!!expects_response}`);

    return new Response(JSON.stringify({
      delivered: true,
      recipient_user_id: recipientProfile.user_id,
      recipient_name: recipientProfile.full_name,
      recipient_email: recipientProfile.email,
      method: 'notification',
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('send-internal-message error:', e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
