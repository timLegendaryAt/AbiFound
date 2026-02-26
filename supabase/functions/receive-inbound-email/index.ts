import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Webhook } from 'https://esm.sh/svix@1.24.0';
import {
  createGoogleCalendarEvent,
  stripQuotedReplies,
} from '../_shared/scheduling-utils.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/** Strip Re:/Fwd:/Fw: prefixes and trim */
function normalizeSubject(subject: string): string {
  return subject.replace(/^(re|fwd?|fw)\s*:\s*/gi, '').trim();
}

/** Extract email addresses from an RFC822 header value */
function extractEmailsFromHeaderValue(headerValue: string): string[] {
  const emails: string[] = [];
  for (const part of headerValue.split(',')) {
    const trimmed = part.trim();
    const bracketMatch = trimmed.match(/<([^>]+@[^>]+)>/);
    if (bracketMatch) {
      const addr = bracketMatch[1].toLowerCase().trim();
      if (!emails.includes(addr)) emails.push(addr);
    } else if (trimmed.includes('@') && /^[^\s]+@[^\s]+\.[^\s]+$/.test(trimmed)) {
      const addr = trimmed.toLowerCase().trim();
      if (!emails.includes(addr)) emails.push(addr);
    }
  }
  return emails;
}

/** Parse To and Cc headers from raw RFC822 email text */
function parseRawEmailHeaders(rawStr: string): { to: string[]; cc: string[] } {
  const result = { to: [] as string[], cc: [] as string[] };
  const headerEndIdx = rawStr.indexOf('\r\n\r\n');
  const headerSection = headerEndIdx > -1 ? rawStr.substring(0, headerEndIdx) : rawStr.substring(0, 4000);
  const unfolded = headerSection.replace(/\r?\n[ \t]+/g, ' ');

  for (const headerName of ['To', 'Cc'] as const) {
    const regex = new RegExp(`^${headerName}:\\s*(.+)$`, 'im');
    const match = unfolded.match(regex);
    if (match) {
      const key = headerName.toLowerCase() as 'to' | 'cc';
      result[key] = extractEmailsFromHeaderValue(match[1]);
    }
  }
  return result;
}

/** Fetch full email content + headers from Resend API */
async function fetchEmailContent(emailId: string) {
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  if (!resendApiKey) return null;

  try {
    const res = await fetch(`https://api.resend.com/emails/receiving/${emailId}`, {
      headers: { Authorization: `Bearer ${resendApiKey}` },
    });

    if (!res.ok) {
      console.error(`Resend API error ${res.status}: ${res.statusText}`);
      await res.text();
      return null;
    }

    const data = await res.json();
    const headerMap: Record<string, string> = {};
    const rawHeaders = data.headers || [];
    if (Array.isArray(rawHeaders)) {
      for (const h of rawHeaders) {
        if (h.name) headerMap[h.name.toLowerCase()] = h.value;
      }
    }

    const ccAddresses: string[] = [];
    if (data.cc) {
      if (Array.isArray(data.cc)) {
        for (const addr of data.cc) {
          const clean = typeof addr === 'string'
            ? (addr.includes('<') ? addr.match(/<(.+?)>/)?.[1] || addr : addr)
            : addr;
          ccAddresses.push(clean.toLowerCase().trim());
        }
      } else if (typeof data.cc === 'string') {
        ccAddresses.push(data.cc.toLowerCase().trim());
      }
    }

    const toAddrs: string[] = [];
    if (data.to) {
      const toArr = Array.isArray(data.to) ? data.to : [data.to];
      for (const addr of toArr) {
        const clean = typeof addr === 'string'
          ? (addr.includes('<') ? addr.match(/<(.+?)>/)?.[1] || addr : addr)
          : addr;
        toAddrs.push(clean.toLowerCase().trim());
      }
    }

    if (headerMap['to']) {
      for (const part of headerMap['to'].split(',')) {
        const match = part.match(/<(.+?)>/) || [null, part.trim()];
        const addr = (match[1] || '').toLowerCase().trim();
        if (addr && addr.includes('@') && !toAddrs.includes(addr)) toAddrs.push(addr);
      }
    }
    if (headerMap['cc']) {
      for (const part of headerMap['cc'].split(',')) {
        const match = part.match(/<(.+?)>/) || [null, part.trim()];
        const addr = (match[1] || '').toLowerCase().trim();
        if (addr && addr.includes('@') && !ccAddresses.includes(addr)) ccAddresses.push(addr);
      }
    }

    // Fetch raw email for complete recipient list
    if (data.raw) {
      let rawEmailText: string | null = null;
      if (typeof data.raw === 'object' && data.raw !== null && 'download_url' in data.raw) {
        try {
          const rawRes = await fetch(data.raw.download_url);
          if (rawRes.ok) {
            rawEmailText = await rawRes.text();
          } else {
            await rawRes.text();
          }
        } catch (dlErr) {
          console.error('Error downloading raw email:', dlErr);
        }
      } else if (typeof data.raw === 'string') {
        rawEmailText = data.raw;
      }

      if (rawEmailText) {
        const rawParsed = parseRawEmailHeaders(rawEmailText);
        for (const addr of rawParsed.to) if (!toAddrs.includes(addr)) toAddrs.push(addr);
        for (const addr of rawParsed.cc) if (!ccAddresses.includes(addr)) ccAddresses.push(addr);
      }
    }

    return {
      html: data.html || null,
      text: data.text || null,
      messageId: data.message_id || headerMap['message-id'] || null,
      inReplyTo: headerMap['in-reply-to'] || null,
      references: headerMap['references'] || null,
      cc: ccAddresses,
      to: toAddrs,
    };
  } catch (err) {
    console.error('Failed to fetch email from Resend:', err);
    return null;
  }
}

/** Find conversation by threading headers */
async function findConversationByHeaders(
  supabase: any,
  inReplyTo: string | null,
  references: string | null,
): Promise<string | null> {
  if (!inReplyTo && !references) return null;
  const refIds = [
    ...(inReplyTo ? [inReplyTo] : []),
    ...(references ? references.split(/\s+/).filter(Boolean) : []),
  ];
  const uniqueIds = [...new Set(refIds)];

  for (const refId of uniqueIds) {
    const { data } = await supabase.from('conversations').select('id').eq('email_thread_id', refId).single();
    if (data) return data.id;
  }
  for (const refId of uniqueIds) {
    const { data } = await supabase.from('messages').select('conversation_id').eq('external_message_id', refId).limit(1).single();
    if (data) return data.conversation_id;
  }
  return null;
}

/** Fallback: match by normalized subject */
async function findConversationBySubject(
  supabase: any,
  subject: string,
  companyId: string | null,
  userId: string | null,
): Promise<string | null> {
  const normalized = normalizeSubject(subject);
  if (!normalized) return null;
  const { data: convos } = await supabase.from('conversations').select('id, email_subject')
    .eq('type', 'external').eq('external_source', 'email').order('updated_at', { ascending: false }).limit(50);
  if (!convos || convos.length === 0) return null;

  for (const conv of convos) {
    if (normalizeSubject(conv.email_subject || '') !== normalized) continue;
    if (userId) {
      const { data: p } = await supabase.from('conversation_participants').select('id').eq('conversation_id', conv.id).eq('user_id', userId).single();
      if (p) return conv.id;
    } else if (companyId) {
      const { data: ps } = await supabase.from('conversation_participants').select('user_id').eq('conversation_id', conv.id).limit(1);
      if (ps?.length) {
        const { data: prof } = await supabase.from('profiles').select('company_id').eq('user_id', ps[0].user_id).single();
        if (prof?.company_id === companyId) return conv.id;
      }
    }
  }
  return null;
}

/** Check if text looks like a confirmation */
function looksLikeConfirmation(text: string): boolean {
  if (/\b(reschedule|can'?t make it|won'?t work|doesn'?t work|don'?t work|different time|alternative|another time|won'?t be able|can'?t attend|can'?t do|doesn'?t suit|not available|unavailable)\b/i.test(text)) return false;
  if (/\b(yes|confirm|perfect|sounds good|let'?s do|works for me|that works|go ahead|do it|approved?|proceed|please do|absolutely|sure|okay|ok)\b/i.test(text)) return true;
  if (/\b(go with|book it|schedule it|lock it in|i'?m in|count me in|let'?s go with)\b/i.test(text)) return true;
  if (/\b(option|slot|choice|number)\s*\d/i.test(text)) return true;
  if (/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+(works|is good|is fine|is great|is perfect|looks good|for me)\b/i.test(text)) return true;
  if (/\b\d{1,2}(:\d{2})?\s*(am|pm)?\s+(works|is good|is fine|is great|is perfect|slot)\b/i.test(text)) return true;
  if (/\b(i'?m free|that time works|that date works|that slot works)\b/i.test(text)) return true;
  return false;
}

/** Match reply text against slot labels */
function matchSlotByContent(text: string, slots: { start_at: string; end_at: string; label: string }[]): number {
  const lower = text.toLowerCase();
  const optionMatch = lower.match(/(?:option|slot|choice|number)\s*(\d)/);
  if (optionMatch) {
    const idx = parseInt(optionMatch[1], 10) - 1;
    if (idx >= 0 && idx < slots.length) return idx;
  }
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const mentionedDays = days.filter(d => lower.includes(d));
  const timeMatch = lower.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i);
  const mentionedTime = timeMatch ? timeMatch[1].replace(/\s+/g, '').toLowerCase() : null;
  let bestIdx = -1, bestScore = 0;
  for (let i = 0; i < slots.length; i++) {
    const label = slots[i].label.toLowerCase();
    let score = 0;
    for (const day of mentionedDays) if (label.includes(day)) score += 2;
    if (mentionedTime) {
      const labelTimeMatch = label.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i);
      if (labelTimeMatch) {
        const lt = labelTimeMatch[1].replace(/\s+/g, '').toLowerCase();
        if (lt === mentionedTime) score += 3;
        else if (lt.replace(/:.*/, '') === mentionedTime.replace(/:.*/, '')) score += 1;
      }
    }
    if (score > bestScore) { bestScore = score; bestIdx = i; }
  }
  return bestIdx >= 0 ? bestIdx : 0;
}

/** Check for pending scheduling proposal */
async function hasSchedulingProposal(supabase: any, conversationId: string): Promise<boolean> {
  const { data } = await supabase.from('messages').select('id').eq('conversation_id', conversationId).eq('message_type', 'scheduling_proposal').limit(1);
  return !!(data && data.length > 0);
}

/** Call an edge function server-to-server */
async function callEdgeFunction(
  supabaseUrl: string,
  serviceKey: string,
  functionName: string,
  payload: Record<string, unknown>,
  timeoutMs?: number,
): Promise<any> {
  const controller = timeoutMs ? new AbortController() : undefined;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller?.signal,
    });
    if (timer) clearTimeout(timer);
    if (!res.ok) {
      console.error(`Edge function ${functionName} returned ${res.status}`);
      return null;
    }
    const ct = res.headers.get('content-type') || '';
    return ct.includes('application/json') ? await res.json() : { content: await res.text() };
  } catch (err) {
    if (timer) clearTimeout(timer);
    if (err instanceof DOMException && err.name === 'AbortError') {
      console.error(`Edge function ${functionName} timed out after ${timeoutMs}ms`);
      return null;
    }
    console.error(`Failed to call ${functionName}:`, err);
    return null;
  }
}

/** Send an email reply via Resend */
async function sendEmailReply(
  to: string,
  subject: string,
  textBody: string,
  fromEmail: string,
  inReplyTo?: string | null,
  cc?: string[],
): Promise<{ success: boolean; resendMessageId: string | null }> {
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  if (!resendApiKey) return { success: false, resendMessageId: null };
  try {
    const headers: Record<string, string> = {};
    if (inReplyTo) { headers['In-Reply-To'] = inReplyTo; headers['References'] = inReplyTo; }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: fromEmail, to: [to], cc: cc?.length ? cc : undefined, subject: `Re: ${subject}`, text: textBody, headers }),
    });
    if (!res.ok) { console.error('Resend send error:', res.status, await res.text()); return { success: false, resendMessageId: null }; }
    const resData = await res.json();
    return { success: true, resendMessageId: resData?.id ? `<${resData.id}@resend.dev>` : null };
  } catch (err) {
    console.error('Failed to send email reply:', err);
    return { success: false, resendMessageId: null };
  }
}

/** Strip markdown from AI text */
function stripMarkdown(text: string): string {
  return text.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1').replace(/#{1,6}\s+/g, '')
    .replace(/`{1,3}[^`]*`{1,3}/g, (m) => m.replace(/`/g, ''))
    .replace(/^[\s]*[-*]\s+/gm, '- ').replace(/^\s*>\s?/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\n{3,}/g, '\n\n').trim();
}

/** Format text for email reply */
function formatTextAsPlain(text: string, contactName: string): string {
  const stripped = stripMarkdown(text).replace(/^(Hi|Hello|Hey)\s+[^,\n]+[,!]?\s*/i, '');
  return `Hi ${contactName},\n\n${stripped}\n\nI'm still in training, let me know if anything isn't right.\n-Abi`;
}

/** Get recent thread messages */
async function getThreadMessages(supabase: any, conversationId: string, limit: number) {
  const { data } = await supabase.from('messages')
    .select('content, external_sender_name, is_external, created_at, message_type')
    .eq('conversation_id', conversationId).order('created_at', { ascending: false }).limit(limit);
  return (data || []).reverse();
}

// ==================== MAIN HANDLER ====================

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    // --- Verify webhook signature ---
    const webhookSecret = Deno.env.get('RESEND_WEBHOOK_SECRET');
    const rawBody = await req.text();

    if (webhookSecret) {
      const svixId = req.headers.get('svix-id');
      const svixTimestamp = req.headers.get('svix-timestamp');
      const svixSignature = req.headers.get('svix-signature');
      if (!svixId || !svixTimestamp || !svixSignature) {
        return new Response(JSON.stringify({ error: 'Missing webhook signature headers' }), {
          status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const wh = new Webhook(webhookSecret);
      try {
        wh.verify(rawBody, { 'svix-id': svixId, 'svix-timestamp': svixTimestamp, 'svix-signature': svixSignature });
      } catch (err) {
        console.error('Webhook signature verification failed:', err);
        return new Response(JSON.stringify({ error: 'Invalid webhook signature' }), {
          status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const body = JSON.parse(rawBody);
    console.log('Inbound email webhook received:', JSON.stringify(body).substring(0, 500));

    if (body.type !== 'email.received') {
      return new Response(JSON.stringify({ success: true, ignored: true }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const emailData = body.data;
    const emailId = emailData.email_id || emailData.id;
    const fromEmail = emailData.from;
    const toAddresses: string[] = Array.isArray(emailData.to) ? emailData.to : [emailData.to];
    const webhookSubject = emailData.subject || '(No subject)';

    let senderName = fromEmail.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
    let senderEmail = fromEmail;
    const nameMatch = fromEmail.match(/^(.+?)\s*<(.+?)>$/);
    if (nameMatch) { senderName = nameMatch[1].trim(); senderEmail = nameMatch[2].trim(); }

    const fullEmail = emailId ? await fetchEmailContent(emailId) : null;
    const textBody = fullEmail?.text || emailData.text || '';
    const htmlBody = fullEmail?.html || emailData.html || null;
    const subject = webhookSubject;
    const inReplyTo = fullEmail?.inReplyTo || null;
    const references = fullEmail?.references || null;
    const messageId = fullEmail?.messageId || null;

    // --- Match recipient to company or user ---
    let company = null;
    let matchedUser = null;

    for (const toAddr of toAddresses) {
      const cleanTo = toAddr.includes('<') ? toAddr.match(/<(.+?)>/)?.[1] || toAddr : toAddr;
      const cleanEmail = cleanTo.toLowerCase().trim();
      const { data: companyData } = await supabase.from('companies').select('id, name, company_email').eq('company_email', cleanEmail).single();
      if (companyData) { company = companyData; break; }
      const { data: userData } = await supabase.from('profiles').select('user_id, full_name, user_email, company_id').eq('user_email', cleanEmail).single();
      if (userData) { matchedUser = userData; break; }
    }

    if (!company && !matchedUser) {
      console.log('No company or user found for:', toAddresses);
      return new Response(JSON.stringify({ success: false, error: 'No matching recipient found' }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // --- Thread matching ---
    let conversationId: string | null = await findConversationByHeaders(supabase, inReplyTo, references);
    if (!conversationId) {
      conversationId = await findConversationBySubject(supabase, subject, company?.id || null, matchedUser?.user_id || null);
    }

    if (!conversationId) {
      const { data: newConv, error: convError } = await supabase.from('conversations').insert({
        title: subject, type: 'external', external_source: 'email',
        email_thread_id: messageId || `email-${crypto.randomUUID()}`, email_subject: subject,
      }).select('id').single();
      if (convError) throw convError;
      conversationId = newConv.id;

      if (company) {
        const { data: companyMembers } = await supabase.from('profiles').select('user_id').eq('company_id', company.id);
        if (companyMembers?.length) {
          await supabase.from('conversation_participants').insert(
            companyMembers.map((m: any) => ({ conversation_id: conversationId!, user_id: m.user_id }))
          );
        }
      } else if (matchedUser) {
        await supabase.from('conversation_participants').insert({ conversation_id: conversationId, user_id: matchedUser.user_id });
      }
    } else {
      const { data: existingConv } = await supabase.from('conversations').select('email_thread_id').eq('id', conversationId).single();
      const updateData: any = { updated_at: new Date().toISOString() };
      if (!existingConv?.email_thread_id && messageId) updateData.email_thread_id = messageId;
      await supabase.from('conversations').update(updateData).eq('id', conversationId);
    }

    // --- Deduplication ---
    if (messageId) {
      const { data: existing } = await supabase.from('messages').select('id').eq('external_message_id', messageId).limit(1);
      if (existing?.length) {
        console.log('Duplicate webhook, skipping:', messageId);
        return new Response(JSON.stringify({ status: 'duplicate_skipped' }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // --- Insert message ---
    const { data: message, error: msgError } = await supabase.from('messages').insert({
      conversation_id: conversationId, content: textBody || '(No text content)',
      html_content: htmlBody, subject, is_external: true,
      external_sender_name: senderName, external_sender_email: senderEmail.toLowerCase(),
      external_message_id: messageId,
    }).select('id').single();
    if (msgError) throw msgError;

    // --- Staleness guard ---
    const webhookCreatedAt = new Date(emailData.created_at || Date.now());
    const ageMs = Date.now() - webhookCreatedAt.getTime();
    if (ageMs > 5 * 60 * 1000) {
      console.log(`Stale webhook (${Math.round(ageMs / 1000)}s old) — stored, skipping AI`);
      return new Response(JSON.stringify({ status: 'stale_stored', message_id: message.id }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userId = matchedUser?.user_id || null;
    const companyId = company?.id || matchedUser?.company_id || null;
    const replyFromEmail = matchedUser?.user_email || company?.company_email || 'noreply@dashboard.abifound.com';

    // --- Collect thread participants ---
    const allEmails = new Set<string>();
    allEmails.add(senderEmail.toLowerCase());
    for (const addr of toAddresses) {
      const clean = addr.includes('<') ? addr.match(/<(.+?)>/)?.[1] || addr : addr;
      allEmails.add(clean.toLowerCase().trim());
    }
    if (fullEmail?.cc) for (const addr of fullEmail.cc) allEmails.add(addr.toLowerCase().trim());
    if (fullEmail?.to) for (const addr of fullEmail.to) allEmails.add(addr.toLowerCase().trim());
    allEmails.delete(replyFromEmail.toLowerCase());

    const { data: convRecord } = await supabase.from('conversations').select('thread_participants').eq('id', conversationId).single();
    const existingParticipants = new Set<string>(convRecord?.thread_participants || []);
    for (const e of allEmails) existingParticipants.add(e);
    const threadParticipants = [...existingParticipants];
    await supabase.from('conversations').update({ thread_participants: threadParticipants }).eq('id', conversationId);

    const ccRecipients = threadParticipants.filter(e => e !== senderEmail.toLowerCase());

    // ========================================
    // Step 1: Check for scheduling slot confirmation (stateful — keep as-is)
    // ========================================
    let confirmationHandled = false;
    if (conversationId && await hasSchedulingProposal(supabase, conversationId!) && looksLikeConfirmation(textBody)) {
      const { data: proposals } = await supabase.from('messages')
        .select('html_content').eq('conversation_id', conversationId).eq('message_type', 'scheduling_proposal')
        .order('created_at', { ascending: false }).limit(1);

      if (proposals?.length && proposals[0].html_content) {
        try {
          const proposalData = JSON.parse(proposals[0].html_content);
          const slots = proposalData.proposedSlots as { start_at: string; end_at: string; label: string }[];

          if (slots?.length) {
            const slotIdx = matchSlotByContent(textBody, slots);
            const confirmedSlot = slots[slotIdx];

            let eventUserId = userId;
            if (!eventUserId && companyId) {
              const { data: owner } = await supabase.from('profiles').select('user_id')
                .eq('company_id', companyId).eq('company_role', 'owner').limit(1).single();
              eventUserId = owner?.user_id || null;
            }

            const eventCompanyId = companyId || matchedUser?.company_id;

            if (eventUserId && eventCompanyId) {
              const attendees: string[] = [eventUserId];
              const attendeeEmails: string[] = [senderEmail.toLowerCase()];

              const { data: matchedProfile } = await supabase.from('profiles')
                .select('user_id').ilike('email', senderEmail.toLowerCase()).limit(1).single();
              if (matchedProfile && matchedProfile.user_id !== eventUserId) attendees.push(matchedProfile.user_id);

              // Merge thread participant emails
              const { data: convForP } = await supabase.from('conversations').select('thread_participants').eq('id', conversationId).single();
              for (const tpEmail of (convForP?.thread_participants || [])) {
                const lower = tpEmail.toLowerCase();
                if (!attendeeEmails.includes(lower) && lower !== replyFromEmail.toLowerCase()) {
                  attendeeEmails.push(lower);
                  const { data: tpProfile } = await supabase.from('profiles').select('user_id').ilike('email', lower).limit(1).maybeSingle();
                  if (tpProfile && !attendees.includes(tpProfile.user_id)) attendees.push(tpProfile.user_id);
                }
              }

              const { error: eventError } = await supabase.from('calendar_events').insert({
                company_id: eventCompanyId, created_by: eventUserId,
                title: `Meeting with ${senderName}`, start_at: confirmedSlot.start_at, end_at: confirmedSlot.end_at,
                event_type: 'private', notes: `Scheduled via email. Contact: ${senderEmail}`,
                attendees, attendee_emails: attendeeEmails,
              });

              if (!eventError) {
                await createGoogleCalendarEvent(supabase, eventUserId, eventCompanyId, {
                  title: `Meeting with ${senderName}`, start_at: confirmedSlot.start_at, end_at: confirmedSlot.end_at,
                  attendeeEmails, notes: `Scheduled via email. Contact: ${senderEmail}`,
                });

                const confirmText = `Hi ${senderName},\n\nYour meeting has been confirmed for ${confirmedSlot.label}.\n\nLooking forward to it!`;
                const sendResult = await sendEmailReply(senderEmail, subject, confirmText, replyFromEmail, messageId, ccRecipients);

                await supabase.from('messages').insert({
                  conversation_id: conversationId, content: `Meeting confirmed: ${confirmedSlot.label}`,
                  is_external: false, message_type: 'scheduling_confirmed',
                  external_message_id: sendResult.resendMessageId || null,
                });

                confirmationHandled = true;
                console.log('Slot confirmation handled:', confirmedSlot.label);
              }
            }
          }
        } catch (err) {
          console.error('Failed to process scheduling confirmation:', err);
        }
      }
    }

    // ========================================
    // Step 2: UNIFIED PLANNER PIPELINE (replaces intent-classifier + gate routing + scheduling gate)
    // ========================================
    if (!confirmationHandled && companyId) {
      try {
        // Build message history from thread
        const threadMessages = await getThreadMessages(supabase, conversationId!, 5);
        const plannerMessages = threadMessages.map((m: any) => ({
          role: m.is_external ? 'user' : 'assistant',
          content: m.content,
        }));

        // Build structured email headers for downstream agents
        const emailHeaders = {
          from: senderEmail.toLowerCase(),
          to: (fullEmail?.to || toAddresses.map(a => {
            const clean = a.includes('<') ? a.match(/<(.+?)>/)?.[1] || a : a;
            return clean.toLowerCase().trim();
          })),
          cc: fullEmail?.cc || [],
        };
        const extraContext = `Email from ${senderName} <${senderEmail}>, subject: \"${subject}\". Thread participants: ${threadParticipants.join(', ')}. Email headers: ${JSON.stringify(emailHeaders)}. Trigger source: email.`;

        // Call the unified workflow-planner
        const plan = await callEdgeFunction(supabaseUrl, supabaseServiceKey, 'workflow-planner', {
          messages: plannerMessages,
          company_id: companyId,
          user_id: userId,
          trigger_source: 'email',
          context: extraContext,
        }, 120000);

        if (plan && plan.steps && plan.steps.length > 0) {
          // Action needed — create workflow_runs and call executor
          console.log(`Planner returned ${plan.steps.length} step(s): ${plan.summary}`);

          const workflowSteps = plan.steps.map((s: any) => ({
            step_number: s.step_number,
            gate_id: null,
            gate_name: s.tool_name,
            confidence: 100,
            status: 'pending',
            action_description: s.description,
            result: null, error: null,
            started_at: null, completed_at: null,
          }));

          const { data: wfRow } = await supabase.from('workflow_runs').insert({
            company_id: companyId,
            triggered_by: userId,
            trigger_source: 'email',
            trigger_summary: textBody.substring(0, 300),
            trigger_ref_id: messageId || null,
            status: 'planned',
            steps: workflowSteps,
            plan_steps: plan.steps,
            interim_message: plan.summary,
            raw_message: plan._raw_message || textBody.substring(0, 2000),
            user_context: (plan._user_context || extraContext) + `\nEMAIL_HEADERS_JSON:${JSON.stringify(emailHeaders)}`,
          }).select('id').single();

          if (wfRow?.id) {
            // Execute via the generic executor
            const execResult = await callEdgeFunction(supabaseUrl, supabaseServiceKey, 'workflow-executor', {
              workflow_run_id: wfRow.id,
            }, 120000);

            console.log(`Workflow ${wfRow.id} completed with status: ${execResult?.status}`);

            // If completed, generate and send a summary email
            if (execResult?.status === 'completed') {
              const summaryResult = await callEdgeFunction(supabaseUrl, supabaseServiceKey, 'abi-chat', {
                messages: [
                  ...plannerMessages,
                  { role: 'user', content: `The workflow completed. Results: ${JSON.stringify(execResult.steps?.map((s: any) => ({ tool: s.gate_name, status: s.status, result: s.result })))}. Summarize what was accomplished in a kind tone but don't tell the users they will see invites. Do NOT use markdown.` },
                ],
                stream: false,
              }, 120000);

              if (summaryResult?.content) {
                const replyText = formatTextAsPlain(summaryResult.content, senderName);
                const sendResult = await sendEmailReply(senderEmail, subject, replyText, replyFromEmail, messageId, ccRecipients);
                await supabase.from('messages').insert({
                  conversation_id: conversationId, content: summaryResult.content,
                  is_external: false, message_type: 'workflow_summary',
                  external_message_id: sendResult.resendMessageId || null,
                });
              }
            }
          }
        } else {
          // No action needed — check if Abi is being asked something
          console.log('Planner: conversational or no tools needed');

          // Quick check: is the email directed at Abi?
          const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
          if (LOVABLE_API_KEY) {
            try {
              const detectController = new AbortController();
              const detectTimer = setTimeout(() => detectController.abort(), 120000);
              const detectResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
                method: 'POST',
                headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, 'Content-Type': 'application/json' },
                signal: detectController.signal,
                body: JSON.stringify({
                  model: 'google/gemini-2.5-flash-lite',
                  messages: [
                    { role: 'system', content: `You analyze emails where Abi (an AI assistant) is a recipient or CC. Determine if the sender is asking Abi to do something or answer a question. Only flag requests directed AT Abi, not emails where Abi is CC'd for awareness.` },
                    { role: 'user', content: `From: ${senderName} <${senderEmail}>\nSubject: ${subject}\n\n${textBody.substring(0, 1000)}` },
                  ],
                  tools: [{
                    type: 'function',
                    function: {
                      name: 'detect_abi_request',
                      description: 'Determine if the email contains a request directed at Abi.',
                      parameters: {
                        type: 'object',
                        properties: {
                          has_request: { type: 'boolean' },
                          request_summary: { type: 'string' },
                        },
                        required: ['has_request', 'request_summary'],
                        additionalProperties: false,
                      },
                    },
                  }],
                  tool_choice: { type: 'function', function: { name: 'detect_abi_request' } },
                }),
              });
              clearTimeout(detectTimer);

              if (detectResponse.ok) {
                const detectData = await detectResponse.json();
                const toolCall = detectData.choices?.[0]?.message?.tool_calls?.[0];
                let detection = { has_request: false };
                if (toolCall?.function?.arguments) {
                  try { detection = JSON.parse(toolCall.function.arguments); } catch { /* ignore */ }
                }

                if (detection.has_request) {
                  const chatResult = await callEdgeFunction(supabaseUrl, supabaseServiceKey, 'abi-chat', {
                    messages: plannerMessages,
                    system_prompt_override: `You are Abi, an intelligent business assistant replying to an email. Be helpful, concise, professional. The sender is ${senderName}. Write plain text only, no markdown. Do not include a greeting.`,
                    stream: false,
                  }, 120000);

                  if (chatResult?.content) {
                    const replyText = formatTextAsPlain(chatResult.content, senderName);
                    const sendResult = await sendEmailReply(senderEmail, subject, replyText, replyFromEmail, messageId, ccRecipients);
                    await supabase.from('messages').insert({
                      conversation_id: conversationId, content: chatResult.content,
                      is_external: false, message_type: 'abi_fallback_reply',
                      external_message_id: sendResult.resendMessageId || null,
                    });
                    console.log('Abi conversational reply sent');
                  }
                } else {
                  console.log('Abi CC\'d for awareness only — staying silent');
                }
              } else {
                await detectResponse.text();
              }
            } catch (detectErr) {
              console.error('Abi request detection failed:', detectErr);
            }
          }
        }
      } catch (pipelineErr) {
        console.error('Unified pipeline failed, attempting fallback:', pipelineErr);

        // Fallback: try a simple Abi chat reply
        try {
          const threadMessages = await getThreadMessages(supabase, conversationId!, 5);
          const chatMessages = threadMessages.map((m: any) => ({
            role: m.is_external ? 'user' : 'assistant', content: m.content,
          }));
          const result = await callEdgeFunction(supabaseUrl, supabaseServiceKey, 'abi-chat', {
            messages: chatMessages,
            system_prompt_override: `You are Abi, replying to an email. Be helpful and professional. Sender: ${senderName}. Plain text only, no markdown, no greeting.`,
            stream: false,
          }, 120000);
          if (result?.content) {
            const replyText = formatTextAsPlain(result.content, senderName);
            const ccForFallback = threadParticipants.filter(e => e !== senderEmail.toLowerCase());
            const sendResult = await sendEmailReply(senderEmail, subject, replyText, replyFromEmail, messageId, ccForFallback);
            await supabase.from('messages').insert({
              conversation_id: conversationId, content: result.content,
              is_external: false, message_type: 'abi_fallback_reply',
              external_message_id: sendResult.resendMessageId || null,
            });
          }
        } catch (fallbackErr) {
          console.error('Fallback also failed:', fallbackErr);
        }
      }
    }

    // --- Check for waiting workflows to resume ---
    try {
      if (senderEmail) {
        const senderLower = senderEmail.toLowerCase();
        const { data: waitingRuns } = await supabase.from('workflow_runs')
          .select('*').eq('status', 'waiting').not('waiting_for', 'is', null);

        if (waitingRuns?.length) {
          for (const waitingRun of waitingRuns) {
            const waitingFor = (waitingRun.waiting_for || '').toLowerCase();
            const senderNameLower = (senderName || '').toLowerCase();
            let matches = false;

            if (waitingFor.startsWith('response_from:')) {
              matches = waitingFor.replace('response_from:', '').trim() === senderLower;
            } else if (waitingFor.startsWith('response_from_name:')) {
              const expected = waitingFor.replace('response_from_name:', '').trim();
              matches = senderNameLower.includes(expected) || expected.includes(senderNameLower.split(' ')[0]);
            } else {
              matches = waitingFor.includes(senderLower) ||
                (senderNameLower.split(' ')[0].length > 2 && waitingFor.includes(senderNameLower.split(' ')[0]));
            }

            if (matches) {
              console.log(`Resuming workflow ${waitingRun.id} — reply from ${senderEmail}`);
              await callEdgeFunction(supabaseUrl, supabaseServiceKey, 'workflow-executor', {
                workflow_run_id: waitingRun.id,
                resume: true,
                resume_result: `Reply received from ${senderName || senderEmail}: ${textBody.substring(0, 500)}`,
              }, 120000);
              break;
            }
          }
        }
      }
    } catch (resumeErr) {
      console.error('Error resuming workflows:', resumeErr);
    }

    // --- Log ---
    await supabase.from('platform_sync_log').insert({
      direction: 'inbound', action: 'receive_email', status: 'success',
      request_data: { from: senderEmail, to: toAddresses, subject, company_id: company?.id || null, user_id: matchedUser?.user_id || null, email_id: emailId },
      response_data: { conversation_id: conversationId, message_id: message.id },
    });

    return new Response(
      JSON.stringify({ success: true, conversation_id: conversationId, message_id: message.id }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    console.error('Error in receive-inbound-email:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
