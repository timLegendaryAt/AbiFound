import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ConversationSendRequest {
  conversation_id: string;
  message_id: string;
  content: string;
  html_content?: string;
}

interface WorkflowSendRequest {
  company_id: string;
  user_id?: string;
  recipient_name: string;
  subject?: string;
  message: string;
  expects_response?: boolean;
  workflow_run_id?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const isServiceCall = token === supabaseServiceKey;

    const body = await req.json();

    // Route: workflow-initiated send (has recipient_name but no conversation_id)
    if (body.recipient_name && !body.conversation_id) {
      return await handleWorkflowSend(supabase, supabaseUrl, supabaseServiceKey, body as WorkflowSendRequest);
    }

    // Route: conversation-based send (existing behavior)
    if (!isServiceCall) {
      const { data: { user }, error: authError } = await supabase.auth.getUser(token);
      if (authError || !user) {
        return new Response(
          JSON.stringify({ error: 'Unauthorized' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return await handleConversationSend(supabase, supabaseUrl, supabaseServiceKey, user, body as ConversationSendRequest);
    }

    // Service call with conversation_id
    return await handleConversationSendService(supabase, supabaseUrl, supabaseServiceKey, body as ConversationSendRequest);
  } catch (error) {
    console.error('Error in send-external-message:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

/**
 * Workflow-initiated send: auto-detects internal vs external recipient.
 * If internal, routes to send-internal-message logic.
 * If external, composes and sends an email via Resend.
 */
async function handleWorkflowSend(
  supabase: any,
  supabaseUrl: string,
  serviceKey: string,
  params: WorkflowSendRequest,
) {
  const { company_id, user_id, recipient_name, subject, message, expects_response, workflow_run_id } = params;

  if (!company_id || !recipient_name) {
    return new Response(JSON.stringify({ error: 'company_id and recipient_name are required' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Step 1: Check if recipient is an internal team member
  const { data: internalProfile } = await supabase
    .from('profiles')
    .select('user_id, full_name, email')
    .eq('company_id', company_id)
    .ilike('full_name', `%${recipient_name}%`)
    .limit(1)
    .maybeSingle();

  if (internalProfile) {
    // Internal recipient — route to send-internal-message
    console.log(`Recipient "${recipient_name}" is internal (${internalProfile.email}), routing to send-internal-message`);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/send-internal-message`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ company_id, recipient_name, subject, message, expects_response, workflow_run_id }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      const result = await res.json();
      return new Response(JSON.stringify({ ...result, routed_to: 'internal' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (err) {
      clearTimeout(timer);
      console.error('Failed to route to send-internal-message:', err);
      return new Response(JSON.stringify({ error: 'Internal routing failed' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  }

  // Step 2: External recipient — resolve email from user_relationships
  const senderUserId = user_id;
  let recipientEmail: string | null = null;
  let resolvedName = recipient_name;

  if (senderUserId) {
    const { data: relationship } = await supabase
      .from('user_relationships')
      .select('email, name')
      .eq('user_id', senderUserId)
      .ilike('name', `%${recipient_name}%`)
      .limit(1)
      .maybeSingle();

    if (relationship?.email) {
      recipientEmail = relationship.email;
      resolvedName = relationship.name || recipient_name;
    }
  }

  // Also try company-wide relationship search if user-specific didn't work
  if (!recipientEmail) {
    const { data: companyProfiles } = await supabase
      .from('profiles')
      .select('user_id')
      .eq('company_id', company_id);

    if (companyProfiles) {
      for (const p of companyProfiles) {
        const { data: rel } = await supabase
          .from('user_relationships')
          .select('email, name')
          .eq('user_id', p.user_id)
          .ilike('name', `%${recipient_name}%`)
          .limit(1)
          .maybeSingle();
        if (rel?.email) {
          recipientEmail = rel.email;
          resolvedName = rel.name || recipient_name;
          break;
        }
      }
    }
  }

  if (!recipientEmail) {
    return new Response(JSON.stringify({
      delivered: false,
      error: `Could not find email for "${recipient_name}". Not found as internal team member or in contacts.`,
    }), {
      status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Step 3: Send via Resend
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  if (!resendApiKey) {
    return new Response(JSON.stringify({ error: 'Email sending not configured (RESEND_API_KEY missing)' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Get sender info
  let senderEmail = 'noreply@dashboard.abifound.com';
  let senderDisplayName = 'Abi';
  if (senderUserId) {
    const { data: senderProfile } = await supabase
      .from('profiles')
      .select('full_name, user_email, email')
      .eq('user_id', senderUserId)
      .single();
    if (senderProfile) {
      senderDisplayName = senderProfile.full_name || 'Abi';
      senderEmail = senderProfile.user_email || senderProfile.email || senderEmail;
    }
  }

  const emailSubject = subject || `Message from ${senderDisplayName}`;

  const resendResponse = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${resendApiKey}`,
    },
    body: JSON.stringify({
      from: `${senderDisplayName} <${senderEmail}>`,
      to: [recipientEmail],
      reply_to: senderEmail,
      subject: emailSubject,
      text: message,
    }),
  });

  const resendData = await resendResponse.json().catch(() => ({}));

  await supabase.from('platform_sync_log').insert({
    direction: 'outbound',
    action: 'send_external_email',
    status: resendResponse.ok ? 'success' : 'error',
    request_data: { to: recipientEmail, subject: emailSubject, recipient_name: resolvedName },
    response_data: resendData,
    error_message: resendResponse.ok ? null : `HTTP ${resendResponse.status}`,
  });

  if (!resendResponse.ok) {
    console.error('Resend API error:', resendResponse.status, resendData);
    return new Response(JSON.stringify({ delivered: false, error: 'Email delivery failed', details: resendData }), {
      status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  console.log(`External message sent to ${resolvedName} (${recipientEmail})`);

  return new Response(JSON.stringify({
    delivered: true,
    recipient_name: resolvedName,
    recipient_email: recipientEmail,
    method: 'email',
    routed_to: 'external',
  }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Conversation-based send for authenticated users */
async function handleConversationSend(
  supabase: any,
  supabaseUrl: string,
  supabaseServiceKey: string,
  user: any,
  body: ConversationSendRequest,
) {
  const { conversation_id, message_id, content, html_content } = body;

  if (!conversation_id || !content) {
    return new Response(
      JSON.stringify({ error: 'conversation_id and content are required' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const { data: conversation, error: convError } = await supabase
    .from('conversations')
    .select('id, type, external_source, external_channel_id, external_organization_id, email_thread_id, email_subject')
    .eq('id', conversation_id)
    .single();

  if (convError || !conversation) {
    return new Response(
      JSON.stringify({ error: 'Conversation not found' }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (conversation.type !== 'external') {
    return new Response(
      JSON.stringify({ success: true, forwarded: false, reason: 'Not an external conversation' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const { data: participant } = await supabase
    .from('conversation_participants')
    .select('id')
    .eq('conversation_id', conversation_id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!participant) {
    return new Response(
      JSON.stringify({ error: 'Not a participant in this conversation' }),
      { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, email, company_id, avatar_url, user_email')
    .eq('user_id', user.id)
    .single();

  if (!profile?.company_id) {
    return new Response(
      JSON.stringify({ error: 'User is not linked to a company' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (conversation.external_source === 'email') {
    return await handleEmailOutbound(supabase, conversation, profile, content, html_content, message_id, conversation_id);
  }

  return await handleAbiVCOutbound(supabase, conversation, profile, content, message_id, conversation_id);
}

/** Service-call conversation-based send (no auth user) */
async function handleConversationSendService(
  supabase: any,
  supabaseUrl: string,
  supabaseServiceKey: string,
  body: ConversationSendRequest,
) {
  // Simplified: just pass through to email outbound if we have a conversation
  const { conversation_id, content } = body;
  if (!conversation_id || !content) {
    return new Response(
      JSON.stringify({ error: 'conversation_id and content are required' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  return new Response(
    JSON.stringify({ success: true, forwarded: false, reason: 'Service call without user context' }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

async function handleEmailOutbound(
  supabase: any,
  conversation: any,
  profile: any,
  content: string,
  htmlContent: string | undefined,
  messageId: string,
  conversationId: string,
) {
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  if (!resendApiKey) {
    return new Response(
      JSON.stringify({ error: 'Email sending not configured' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const { data: company } = await supabase
    .from('companies')
    .select('company_email, name')
    .eq('id', profile.company_id)
    .single();

  if (!company?.company_email) {
    return new Response(
      JSON.stringify({ error: 'Company email not configured' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const senderEmail = profile.user_email || company.company_email;

  const { data: lastExternalMsg } = await supabase
    .from('messages')
    .select('external_sender_email, external_sender_name')
    .eq('conversation_id', conversationId)
    .eq('is_external', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (!lastExternalMsg?.external_sender_email) {
    return new Response(
      JSON.stringify({ error: 'No recipient email found' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const recipientEmail = lastExternalMsg.external_sender_email;
  const subject = conversation.email_subject
    ? (conversation.email_subject.startsWith('Re:') ? conversation.email_subject : `Re: ${conversation.email_subject}`)
    : 'Message from ' + company.name;

  const emailHeaders: Record<string, string> = {};
  if (conversation.email_thread_id) {
    emailHeaders['In-Reply-To'] = conversation.email_thread_id;
    emailHeaders['References'] = conversation.email_thread_id;
  }

  const senderName = profile.full_name || company.name;

  const resendPayload: any = {
    from: `${senderName} <${senderEmail}>`,
    to: [recipientEmail],
    reply_to: senderEmail,
    subject: subject,
    text: content,
    headers: emailHeaders,
  };

  const resendResponse = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${resendApiKey}`,
    },
    body: JSON.stringify(resendPayload),
  });

  const resendData = await resendResponse.json().catch(() => ({}));

  await supabase.from('platform_sync_log').insert({
    direction: 'outbound',
    action: 'send_email',
    status: resendResponse.ok ? 'success' : 'error',
    request_data: { to: recipientEmail, subject, conversation_id: conversationId, message_id: messageId },
    response_data: resendData,
    error_message: resendResponse.ok ? null : `HTTP ${resendResponse.status}`,
  });

  if (!resendResponse.ok) {
    return new Response(
      JSON.stringify({ success: false, forwarded: false, error: 'Failed to send email', details: resendData }),
      { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (resendData.id) {
    await supabase
      .from('conversations')
      .update({ email_thread_id: `<${resendData.id}>` })
      .eq('id', conversationId);
  }

  return new Response(
    JSON.stringify({ success: true, forwarded: true, method: 'email', external_response: resendData }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

async function handleAbiVCOutbound(
  supabase: any,
  conversation: any,
  profile: any,
  content: string,
  messageId: string,
  conversationId: string,
) {
  const { data: endpointSetting } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', 'abifound_api_endpoint')
    .single();

  if (!endpointSetting?.value || endpointSetting.value.includes('[abi-team-provides')) {
    await supabase.from('platform_sync_log').insert({
      direction: 'outbound',
      action: 'send_message',
      status: 'skipped',
      request_data: { conversation_id: conversationId, message_id: messageId, reason: 'Endpoint not configured' },
    });
    return new Response(
      JSON.stringify({ success: true, forwarded: false, reason: 'External endpoint not configured' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const abiFoundSecret = Deno.env.get('ABIFOUND_API_SECRET');
  if (!abiFoundSecret) {
    await supabase.from('platform_sync_log').insert({
      direction: 'outbound',
      action: 'send_message',
      status: 'error',
      request_data: { conversation_id: conversationId, message_id: messageId },
      error_message: 'ABIFOUND_API_SECRET not configured',
    });
    return new Response(
      JSON.stringify({ error: 'Outbound secret not configured' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const outboundPayload = {
    action: 'receive_message',
    payload: {
      company_uuid: profile.company_id,
      channel_uuid: conversation.external_channel_id || undefined,
      sender_name: profile.full_name || profile.email.split('@')[0],
      sender_email: profile.email,
      sender_avatar_url: profile.avatar_url || null,
      content: content,
      platform_message_id: messageId,
      sent_at: new Date().toISOString(),
    },
  };

  const abiResponse = await fetch(endpointSetting.value, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-platform-secret': abiFoundSecret,
    },
    body: JSON.stringify(outboundPayload),
  });

  const abiResponseData = await abiResponse.json().catch(() => ({}));

  await supabase.from('platform_sync_log').insert({
    direction: 'outbound',
    action: 'send_message',
    status: abiResponse.ok ? 'success' : 'error',
    request_data: outboundPayload,
    response_data: abiResponseData,
    error_message: abiResponse.ok ? null : `HTTP ${abiResponse.status}`,
  });

  if (!abiResponse.ok) {
    return new Response(
      JSON.stringify({ success: false, forwarded: false, error: 'Failed to forward message', details: abiResponseData }),
      { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  return new Response(
    JSON.stringify({ success: true, forwarded: true, external_response: abiResponseData }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}
