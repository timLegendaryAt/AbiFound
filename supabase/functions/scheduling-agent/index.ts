import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { extractExplicitTime, buildISOWithTimezone, resolveParticipants, resolveParticipantsByEmail, extractEmailAddresses, fetchUserScheduleData, createGoogleCalendarEvent, detectSchedulingIntent, computeHorizonDays } from '../_shared/scheduling-utils.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface ProposedSlot {
  start_at: string;
  end_at: string;
  label: string;
  title?: string;
}

/**
 * Compute the UTC offset string (e.g. "-08:00") for a given IANA timezone
 * at a specific point in time (to handle DST).
 */
function getTimezoneOffset(timezone: string, date: Date = new Date()): string {
  try {
    // Format in the target timezone to get local components
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const get = (type: string) => parseInt(parts.find(p => p.type === type)?.value || '0', 10);
    const localDate = new Date(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
    const diffMs = localDate.getTime() - date.getTime();
    // Round to nearest minute to avoid sub-second drift
    const diffMin = Math.round(diffMs / 60000);
    const sign = diffMin >= 0 ? '+' : '-';
    const absMin = Math.abs(diffMin);
    const hours = String(Math.floor(absMin / 60)).padStart(2, '0');
    const minutes = String(absMin % 60).padStart(2, '0');
    return `${sign}${hours}:${minutes}`;
  } catch {
    return '+00:00';
  }
}

/**
 * Extract the hour (24h) from a label like "Wed Feb 12, 1:00 PM (30 min)" or "Sat Feb 21, 10:00 AM".
 * Returns null if no time can be parsed.
 */
function extractHourFromLabel(label: string): number | null {
  const match = label.match(/\b(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i);
  if (!match) return null;
  let hour = parseInt(match[1], 10);
  const ampm = match[3].toUpperCase();
  if (ampm === 'PM' && hour !== 12) hour += 12;
  if (ampm === 'AM' && hour === 12) hour = 0;
  return hour;
}

/**
 * Normalize slot timestamps to match the user's configured timezone.
 * If the AI returned timestamps where the local hour doesn't match the label,
 * rebuild the timestamp using the label's stated time in the correct timezone.
 */
function normalizeSlotTimezones(
  slots: ProposedSlot[],
  timezone: string,
  defaultDurationMinutes: number,
): ProposedSlot[] {
  return slots.map(slot => {
    const labelHour = extractHourFromLabel(slot.label);
    if (labelHour === null) return slot; // can't validate without a parseable label

    // Parse the AI-returned start_at and convert to the target timezone
    const startDate = new Date(slot.start_at);
    if (isNaN(startDate.getTime())) return slot;

    // Get the hour as it would appear in the user's timezone
    const localHour = parseInt(
      new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: '2-digit', hour12: false }).format(startDate),
      10
    );

    if (localHour === labelHour) {
      // Timestamps are correct — no adjustment needed
      return slot;
    }

    console.log(`Timezone correction: label says ${labelHour}:00, but start_at in ${timezone} is ${localHour}:00. Rebuilding.`);

    // Extract date components from the original timestamp in the target timezone
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(startDate);
    const get = (type: string) => parseInt(parts.find(p => p.type === type)?.value || '0', 10);
    const year = get('year');
    const month = get('month');
    const day = get('day');

    // Also extract minutes from the label
    const minMatch = slot.label.match(/\b\d{1,2}:(\d{2})\s*(?:AM|PM)\b/i);
    const labelMinute = minMatch ? parseInt(minMatch[1], 10) : 0;

    // Build a Date object representing the intended local time, then compute UTC
    // Create a temporary date to get the correct offset for that specific day
    const tempDate = new Date(Date.UTC(year, month - 1, day, labelHour, labelMinute, 0));
    const offset = getTimezoneOffset(timezone, tempDate);

    // Parse offset to compute the correct UTC time
    const offsetMatch = offset.match(/([+-])(\d{2}):(\d{2})/);
    if (!offsetMatch) return slot;

    const offsetSign = offsetMatch[1] === '+' ? 1 : -1;
    const offsetHours = parseInt(offsetMatch[2], 10);
    const offsetMinutes = parseInt(offsetMatch[3], 10);
    const totalOffsetMs = offsetSign * (offsetHours * 60 + offsetMinutes) * 60000;

    // The intended local time as UTC ms, minus the offset to get true UTC
    const intendedLocalMs = Date.UTC(year, month - 1, day, labelHour, labelMinute, 0);
    const correctedUtcMs = intendedLocalMs - totalOffsetMs;

    const correctedStart = new Date(correctedUtcMs);
    const correctedEnd = new Date(correctedUtcMs + defaultDurationMinutes * 60000);

    // If the original slot had a specific duration, preserve it
    const origDurationMs = new Date(slot.end_at).getTime() - startDate.getTime();
    const finalEnd = origDurationMs > 0 && !isNaN(origDurationMs)
      ? new Date(correctedUtcMs + origDurationMs)
      : correctedEnd;

    console.log(`Corrected: ${slot.start_at} -> ${correctedStart.toISOString()} (${timezone})`);

    return {
      ...slot,
      start_at: correctedStart.toISOString(),
      end_at: finalEnd.toISOString(),
    };
  });
}

function getNextWeekday10AM(timezone: string): ProposedSlot {
  const now = new Date();
  const dayOfWeek = now.getDay();
  let daysToAdd = 1;
  if (dayOfWeek === 5) daysToAdd = 3;
  if (dayOfWeek === 6) daysToAdd = 2;

  const next = new Date(now);
  next.setDate(next.getDate() + daysToAdd);
  next.setHours(10, 0, 0, 0);

  const endTime = new Date(next);
  endTime.setMinutes(endTime.getMinutes() + 60);

  return {
    start_at: next.toISOString(),
    end_at: endTime.toISOString(),
    label: `${next.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: timezone })} at 10:00 AM`,
  };
}

type SchedulingIntent = 'suggest' | 'auto_book' | 'negotiate';

const INTENT_GUIDANCE: Record<SchedulingIntent, string> = {
  suggest: 'Offer 2-3 evenly spaced options across the scheduling horizon. Use selection language like "here are a few open windows" — the person will choose one.',
  auto_book: 'Pick the single best slot available. State it directly and confidently — there are no further rounds of input. Book the meeting.',
  negotiate: 'You are in an ongoing scheduling conversation. Acknowledge any constraints or preferences mentioned in prior context (e.g. "I understand Tuesday doesn\'t work"), then propose adjusted times that avoid those constraints.',
};

const DEFAULT_SYSTEM_PROMPT = `You are a scheduling agent. Your job is to find the best meeting time slot(s) based on ALL participants' availability, existing calendar events, upcoming tasks, and preferences.

Current date/time: {{currentDateTime}}
Timezone: {{timezone}}
Default meeting duration: {{defaultDuration}} minutes

Contact to meet with:
- Name: {{contactName}}
- Company: {{contactCompany}}
- Email: {{contactEmail}}
- Type: {{contactType}}

User's weekly availability:
{{availability}}

Existing calendar events (busy blocks):
{{busyBlocks}}

Upcoming tasks with due dates:
{{tasks}}

{{participantAvailability}}

{{customPreferences}}
{{customInstruction}}
{{emailContext}}
{{timezoneWarning}}

SCHEDULING MODE: {{schedulingIntent}}
{{intentGuidance}}

GUIDELINES:
1. Respond naturally to what the user is actually asking. If they want open slots, give them open slots. If they want to coordinate with others, coordinate.
2. Return a JSON block wrapped in <slots> tags. Each slot needs start_at (ISO 8601 with UTC offset), end_at (ISO 8601 with UTC offset), label (human-readable in the user's timezone), and title (a short descriptive meeting title based on context, e.g. "Pitch Deck Review", "Weekly Sync", "Test Meeting"). If no specific purpose is mentioned, use "Meeting with {contact name}". For auto_book mode return exactly 1 slot; for suggest/negotiate return 2-3 slots.
3. CRITICAL TIMEZONE RULE: All start_at and end_at values MUST use the correct UTC offset for timezone {{timezone}}. NEVER use the "Z" suffix unless the timezone is literally UTC. For example, if the timezone is America/Los_Angeles, use offsets like -08:00 (PST) or -07:00 (PDT). The hour in the ISO timestamp must match the hour shown in the label when converted to the user's timezone.
4. CRITICAL: If the user or email EXPLICITLY mentions a specific time (e.g., "1pm", "at 3:30", "for 2pm today"), you MUST use that EXACT time. Do NOT substitute a different time based on availability. The user's explicit request takes absolute priority over optimal scheduling.
5. Be warm and concise. Don't over-explain your reasoning.
6. Only reference participants, busy blocks, or availability data that is actually provided above. Don't mention or promise to check things you don't have.
7. Never promise future actions like "I'll coordinate with," "I'll send over," or "let me check with." You have what you have -- work with it.
8. If multiple participants are listed above, find times that work for everyone and use group-neutral language. If it's just one person, speak directly to them.
9. AVAILABILITY OVERRIDE: If the user explicitly requests a time outside their configured availability window (e.g., a weekend when only weekdays are enabled), honor their explicit request. The availability window is a preference, not a hard constraint when the user overrides it.

Example for a simple request (note: use the correct offset for {{timezone}}, NOT hardcoded):
Here are a few open windows on your calendar next week:

<slots>
[{"start_at": "2025-02-12T10:00:00{{timezoneOffset}}", "end_at": "2025-02-12T11:00:00{{timezoneOffset}}", "label": "Wed Feb 12, 10:00 AM (60 min)", "title": "Catch-up with John"}]
</slots>`;

function buildSystemPrompt(
  template: string,
  vars: Record<string, string>,
): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(`{{${key}}}`, value);
  }
  return result;
}

/** Lightweight AI extraction of scheduling inputs from raw user message */
async function extractSchedulingInputs(
  rawMessage: string,
  userContext: string,
  intentHint: string,
  agentConfig?: { model?: string; system_prompt?: string; temperature?: string },
  channelConfig?: { system_prompt_prepend?: string; context_filters?: string[]; participant_source?: string } | null,
): Promise<{ participants?: string[]; date_hint?: string; title?: string; scheduling_intent?: string; email_context?: string } | null> {
  const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
  if (!LOVABLE_API_KEY) return null;

  const extractionModel = agentConfig?.model || 'google/gemini-2.5-flash-lite';
  // Pre-split raw_message into latest message vs thread context (structural, stays in code)
  let latestMessage = rawMessage;
  let threadContext = '';
  const threadSplitMatch = rawMessage.match(/^([\s\S]*?)(?=\n\s*(?:On .+wrote:|>))/m);
  if (threadSplitMatch && threadSplitMatch[1].trim().length > 10) {
    latestMessage = threadSplitMatch[1].trim();
    threadContext = rawMessage.slice(threadSplitMatch[1].length).trim();
  }

  const extractionInstructions = `You are a scheduling input extractor. Given a user message and their context, extract scheduling parameters. Return ONLY the function call.

PRIMARY TEXT:
${latestMessage}
${threadContext ? `\nTHREAD CONTEXT (for reference only, do NOT extract requests from here):\n${threadContext}` : ''}`;

  // Strip relationship list from user_context -- extraction should only use message text + email headers (defense in depth)
  const strippedContext = (userContext || '').replace(/\nRelationships \(name \| email[\s\S]*?(?=\n[A-Z]|\n$|$)/, '');

  // Build system content: channel prepend → agent prompt → extraction instructions → context
  const channelPrepend = channelConfig?.system_prompt_prepend || '';
  const systemContent = [
    channelPrepend,
    agentConfig?.system_prompt || '',
    extractionInstructions,
    strippedContext,
  ].filter(Boolean).join('\n\n');

  try {
    const bodyPayload: any = {
      model: extractionModel,
      messages: [
        { role: 'system', content: systemContent },
        { role: 'user', content: rawMessage },
      ],
      tools: [{
        type: 'function',
        function: {
          name: 'extract_scheduling',
          description: 'Extract scheduling parameters from the user message',
          parameters: {
            type: 'object',
            properties: {
              participants: { type: 'array', items: { type: 'string' }, description: 'Full names of people to meet with. ONLY include people who are DIRECTLY mentioned by name in the message body or appear in email headers (To, CC, From). Do NOT include names from the relationship list unless explicitly mentioned.' },
              date_hint: { type: 'string', description: 'When to meet, e.g. "tomorrow at 5pm"' },
              duration_minutes: { type: 'number', description: 'Meeting duration in minutes if explicitly mentioned. E.g. "for an hour" = 60, "30 minute meeting" = 30, "2 hours" = 120. Only set if the user explicitly states a duration.' },
              title: { type: 'string', description: 'Meeting title if mentioned' },
              scheduling_intent: { type: 'string', enum: ['suggest', 'auto_book', 'negotiate'], description: 'auto_book if specific time given, suggest if flexible' },
            },
            required: ['participants'],
            additionalProperties: false,
          },
        },
      }],
      tool_choice: { type: 'function', function: { name: 'extract_scheduling' } },
    };
    if (agentConfig?.temperature) bodyPayload.temperature = parseFloat(agentConfig.temperature);

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bodyPayload),
    });

    if (!response.ok) return null;
    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) return null;
    return JSON.parse(toolCall.function.arguments);
  } catch (err) {
    console.error('Failed to extract scheduling inputs:', err);
    return null;
  }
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
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const isServiceCall = token === supabaseServiceKey;

    let userId: string | null = null;
    if (!isServiceCall) {
      const { data: userData, error: authError } = await supabase.auth.getUser(token);
      if (authError || !userData?.user) {
        return new Response(
          JSON.stringify({ error: 'Unauthorized' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      userId = userData.user.id;
    }

    const reqBody = await req.json();
    let { relationship_id: inputRelationshipId, custom_instruction, email_context, sender_name, sender_email, user_id: overrideUserId, additional_participants: inputAdditionalParticipants, scheduling_intent, date_hint: inputDateHint, participants: inputParticipants } = reqBody;
    
    // === CHANNEL CONFIG: read channel-specific overrides injected by workflow executor ===
    const channelConfig = reqBody.channel_config as { system_prompt_prepend?: string; context_filters?: string[]; response_format?: string; participant_source?: string } | null;
    const triggerSource = reqBody.trigger_source || 'chat';
    const isEmailChannel = triggerSource === 'email';
    
    // === SMART TOOL AGENT: self-extract inputs from raw_message if structured inputs are missing ===
    const { raw_message, user_context, intent_hint, agent_config } = reqBody;
    if (raw_message && !inputRelationshipId && !email_context && (!inputParticipants || inputParticipants.length === 0)) {
      console.log('Scheduling agent: extracting inputs from raw_message via AI');
      const extracted = await extractSchedulingInputs(raw_message, user_context || '', intent_hint || '', agent_config, channelConfig);
      if (extracted) {
        if (extracted.participants?.length && !inputParticipants?.length) inputParticipants = extracted.participants;
        if (extracted.date_hint && !inputDateHint) inputDateHint = extracted.date_hint;
        if (extracted.duration_minutes && !reqBody.duration_minutes) reqBody.duration_minutes = extracted.duration_minutes;
        if (extracted.title && !reqBody.title) reqBody.title = extracted.title;
        if (extracted.scheduling_intent && !scheduling_intent) reqBody.scheduling_intent = extracted.scheduling_intent;
        if (extracted.email_context && !email_context) email_context = extracted.email_context;
        console.log('Extracted scheduling inputs:', JSON.stringify(extracted));

        // Self-filter moved to after profile fetch (needs profile.full_name)
      }
    }
    
    let intentMode: SchedulingIntent = (['suggest', 'auto_book', 'negotiate'].includes(reqBody.scheduling_intent || scheduling_intent) ? (reqBody.scheduling_intent || scheduling_intent) : 'suggest') as SchedulingIntent;
    const effectiveUserId = overrideUserId || userId;
    let effectiveRelationshipId = inputRelationshipId;
    let enrichedAdditionalParticipants = inputAdditionalParticipants || [];

    if (!effectiveUserId) {
      return new Response(
        JSON.stringify({ error: 'No user_id provided for service call' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!effectiveRelationshipId && !email_context && (!inputParticipants || inputParticipants.length === 0) && !raw_message && !user_context) {
      return new Response(
        JSON.stringify({ error: 'Missing relationship_id, email_context, participants, or raw_message' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('company_id, full_name, email, timezone')
      .eq('user_id', effectiveUserId)
      .single();

    if (!profile?.company_id) {
      return new Response(
        JSON.stringify({ error: 'User has no company' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // --- FIX 1: Filter self (requesting user) and system names from inputParticipants ---
    if (inputParticipants && Array.isArray(inputParticipants) && inputParticipants.length > 0) {
      const selfNames = [profile.full_name, sender_name, 'Abi', 'abi'].filter(Boolean).map((n: string) => n.toLowerCase());
      const selfEmails = [profile.email, sender_email].filter(Boolean).map((e: string) => e.toLowerCase());
      const beforeCount = inputParticipants.length;
      inputParticipants = inputParticipants.filter((p: string) => {
        const pLower = p.toLowerCase().trim();
        return !selfNames.some((s: string) => pLower.includes(s) || s.includes(pLower)) &&
               !selfEmails.includes(pLower);
      });
      if (inputParticipants.length !== beforeCount) {
        console.log(`Filtered self/system from participants: ${beforeCount} -> ${inputParticipants.length}`);
      }
    }

    // Self-contained participant resolution: resolve plain names to profiles + schedule data
    let resolvedParticipantProfiles: { user_id: string; full_name: string; email: string }[] = [];
    if (inputParticipants && Array.isArray(inputParticipants) && inputParticipants.length > 0) {
      resolvedParticipantProfiles = await resolveParticipants(supabase, inputParticipants, profile.company_id, effectiveUserId);
      console.log(`Self-contained resolution: ${resolvedParticipantProfiles.length}/${inputParticipants.length} participants:`, resolvedParticipantProfiles.map(p => p.full_name));

      const pNowISO = new Date().toISOString();
      const pHorizonDays = computeHorizonDays(inputDateHint, new Date());
      const pHorizon = new Date();
      pHorizon.setDate(pHorizon.getDate() + pHorizonDays);
      const pHorizonISO = pHorizon.toISOString();

      const participantSchedules = await Promise.all(
        resolvedParticipantProfiles.map(async (p) => {
          const schedule = await fetchUserScheduleData(supabase, p.user_id, profile.company_id, pNowISO, pHorizonISO);
          return { name: p.full_name, email: p.email, user_id: p.user_id, availability: schedule.availability, busy_blocks: schedule.busy_blocks };
        })
      );
      enrichedAdditionalParticipants = [...enrichedAdditionalParticipants, ...participantSchedules];

      // Derive relationship_id from first resolved participant if not provided
      if (!effectiveRelationshipId && resolvedParticipantProfiles.length > 0) {
        const primary = resolvedParticipantProfiles[0];
        const { data: rel } = await supabase
          .from('user_relationships')
          .select('id')
          .eq('user_id', effectiveUserId)
          .ilike('email', primary.email.toLowerCase())
          .limit(1)
          .maybeSingle();
        if (rel) effectiveRelationshipId = rel.id;
      }
    }

    // === Email-header participant resolution ===
    // Use email headers if channel_config says participant_source is email_headers, or if we detect email headers in context
    let unresolvedExternalEmails: string[] = [];
    const userContextStr = user_context || '';
    let parsedEmailHeaders: { from?: string; to?: string[]; cc?: string[] } | null = null;
    const useEmailHeaders = channelConfig?.participant_source === 'email_headers' || isEmailChannel;
    const emailHeadersJsonMatch = userContextStr.match(/EMAIL_HEADERS_JSON:(\{[^}]+\})/);
    if (emailHeadersJsonMatch) {
      try { parsedEmailHeaders = JSON.parse(emailHeadersJsonMatch[1]); } catch { /* ignore */ }
    }
    // Also try inline JSON in extraContext style
    if (!parsedEmailHeaders) {
      const inlineMatch = userContextStr.match(/Email headers:\s*(\{[^}]*"(?:from|to|cc)"[^}]*\})/i);
      if (inlineMatch) {
        try { parsedEmailHeaders = JSON.parse(inlineMatch[1]); } catch { /* ignore */ }
      }
    }

    if (parsedEmailHeaders) {
      const headerEmails = [
        ...(parsedEmailHeaders.to || []),
        ...(parsedEmailHeaders.cc || []),
      ].filter(e => !e.endsWith('@mail.abifound.com') && e !== profile.email?.toLowerCase());

      if (headerEmails.length > 0) {
        console.log('Resolving participants from email headers:', headerEmails);
        const existingIds = new Set(enrichedAdditionalParticipants.map((p: any) => p.user_id).filter(Boolean));
        const headerResolved = await resolveParticipantsByEmail(supabase, headerEmails, profile.company_id, effectiveUserId);
        console.log(`Email header resolution: ${headerResolved.length}/${headerEmails.length} resolved`);

        const hNowISO = new Date().toISOString();
        const hHorizonDays = computeHorizonDays(inputDateHint, new Date());
        const hHorizon = new Date();
        hHorizon.setDate(hHorizon.getDate() + hHorizonDays);
        const hHorizonISO = hHorizon.toISOString();

        for (const resolved of headerResolved) {
          if (resolved.source === 'profile' && resolved.user_id && !existingIds.has(resolved.user_id)) {
            existingIds.add(resolved.user_id);
            const schedule = await fetchUserScheduleData(supabase, resolved.user_id, profile.company_id, hNowISO, hHorizonISO);
            enrichedAdditionalParticipants.push({
              name: resolved.full_name,
              email: resolved.email,
              user_id: resolved.user_id,
              availability: schedule.availability,
              busy_blocks: schedule.busy_blocks,
            });
            // Also add to resolvedParticipantProfiles for attendee list
            if (!resolvedParticipantProfiles.some((p: any) => p.user_id === resolved.user_id)) {
              resolvedParticipantProfiles.push({ user_id: resolved.user_id, full_name: resolved.full_name, email: resolved.email });
            }
            console.log(`Added internal participant from headers: ${resolved.full_name} (${resolved.email})`);
          }
        }

        // --- FIX 2: Collect unresolved external emails ---
        // Any email from headers that didn't resolve to a profile or relationship is still a valid attendee
        const resolvedEmails = new Set(headerResolved.map(r => r.email.toLowerCase()));
        unresolvedExternalEmails = headerEmails.filter(e => !resolvedEmails.has(e.toLowerCase()));
        if (unresolvedExternalEmails.length > 0) {
          console.log('Unresolved external emails (will be added as attendees):', unresolvedExternalEmails);
        }
      }
    }

    // Upgrade intent: if date_hint present and intent is suggest, upgrade to auto_book
    if (inputDateHint && intentMode === 'suggest') {
      intentMode = 'auto_book';
    }

    const horizonDays = computeHorizonDays(inputDateHint, new Date());
    const horizonDate = new Date();
    horizonDate.setDate(horizonDate.getDate() + horizonDays);
    const nowISO = new Date().toISOString();
    const horizonISO = horizonDate.toISOString();
    console.log(`Scheduling horizon: ${horizonDays} days (date_hint: ${inputDateHint || 'none'})`);

    const [
      relationshipResult,
      availabilityResult,
      eventsResult,
      settingsResult,
    ] = await Promise.all([
      effectiveRelationshipId
        ? supabase
            .from('user_relationships')
            .select('name, email, company, phone, type')
            .eq('id', effectiveRelationshipId)
            .eq('user_id', effectiveUserId)
            .single()
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from('user_availability_slots')
        .select('day_of_week, start_time, end_time, is_enabled')
        .eq('user_id', effectiveUserId)
        .eq('is_enabled', true),
      supabase
        .from('calendar_events')
        .select('title, start_at, end_at')
        .eq('company_id', profile.company_id)
        .gte('start_at', nowISO)
        .lte('start_at', horizonISO)
        .order('start_at'),
      // Fetch all needed company_settings keys at once
      supabase
        .from('company_settings')
        .select('key, value')
        .eq('company_id', profile.company_id)
        .in('key', [
          'calendar_timezone',
          'calendar_default_duration',
          'scheduling_custom_preferences',
          'scheduling_agent_model',
          'scheduling_agent_system_prompt',
          'scheduling_agent_max_tokens',
          'scheduling_agent_temperature',
        ]),
    ]);

    if (!email_context && !inputParticipants?.length && unresolvedExternalEmails.length === 0 && !parsedEmailHeaders && (relationshipResult.error || !relationshipResult.data)) {
      return new Response(
        JSON.stringify({ error: 'Relationship not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Derive fallback contact name from resolved data instead of defaulting to 'Unknown'
    let fallbackContactName = sender_name || 'Unknown';
    if (fallbackContactName === 'Unknown') {
      if (resolvedParticipantProfiles.length > 0) {
        fallbackContactName = resolvedParticipantProfiles.map((p: any) => p.full_name).filter(Boolean).join(', ') || 'Unknown';
      } else if (unresolvedExternalEmails.length > 0) {
        fallbackContactName = unresolvedExternalEmails.join(', ');
      }
    }

    const relationship = relationshipResult.data || {
      name: fallbackContactName,
      email: sender_email || resolvedParticipantProfiles[0]?.email || unresolvedExternalEmails[0] || '',
      company: '',
      phone: '',
      type: 'other',
    };
    const availability = availabilityResult.data || [];
    const events = eventsResult.data || [];

    // Parse all settings into a map
    const settingsMap: Record<string, string> = {};
    (settingsResult.data || []).forEach((s: { key: string; value: string | null }) => {
      if (s.value) settingsMap[s.key] = s.value;
    });

    const timezoneIsDefault = !profile.timezone && !settingsMap.calendar_timezone;
    const timezone = profile.timezone || settingsMap.calendar_timezone || 'America/New_York';
    if (timezoneIsDefault) {
      console.warn('Timezone fallback: user has not configured timezone, defaulting to America/New_York');
    }
    const defaultDuration = parseInt(settingsMap.calendar_default_duration || '60', 10);
    const customPreferences = settingsMap.scheduling_custom_preferences || '';
    const agentModel = settingsMap.scheduling_agent_model || 'google/gemini-3-flash-preview';
    const agentSystemPromptTemplate = settingsMap.scheduling_agent_system_prompt || DEFAULT_SYSTEM_PROMPT;
    const agentMaxTokens = settingsMap.scheduling_agent_max_tokens ? parseInt(settingsMap.scheduling_agent_max_tokens, 10) : undefined;
    const agentTemperature = settingsMap.scheduling_agent_temperature ? parseFloat(settingsMap.scheduling_agent_temperature) : undefined;

    // Get workload tasks with due dates in next 2 weeks
    const { data: areas } = await supabase
      .from('workload_areas')
      .select('id')
      .eq('company_id', profile.company_id);

    let tasks: { title: string; due_date: string }[] = [];
    if (areas && areas.length > 0) {
      const areaIds = areas.map((a: { id: string }) => a.id);
      const { data: projects } = await supabase
        .from('workload_projects')
        .select('id')
        .in('area_id', areaIds);

      if (projects && projects.length > 0) {
        const projectIds = projects.map((p: { id: string }) => p.id);
        const { data: taskData } = await supabase
          .from('workload_tasks')
          .select('title, due_date')
          .in('project_id', projectIds)
          .eq('completed', false)
          .not('due_date', 'is', null)
          .gte('due_date', nowISO)
          .lte('due_date', horizonISO);
        tasks = (taskData || []) as { title: string; due_date: string }[];
      }
    }

    // Build template variable values
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const availabilityText = availability.length > 0
      ? availability.map((s: { day_of_week: number; start_time: string; end_time: string }) =>
          `${dayNames[s.day_of_week]}: ${s.start_time} - ${s.end_time}`
        ).join('\n')
      : 'Monday-Friday: 09:00 - 17:00 (default)';

    const busyBlocksText = events.length > 0
      ? events.map((e: { title: string; start_at: string; end_at: string }) =>
          `- ${e.title}: ${new Date(e.start_at).toLocaleString('en-US', { timeZone: timezone })} to ${new Date(e.end_at).toLocaleString('en-US', { timeZone: timezone })}`
        ).join('\n')
      : 'No events scheduled in the next 2 weeks.';

    const tasksText = tasks.length > 0
      ? tasks.map(t => `- ${t.title} (due: ${new Date(t.due_date).toLocaleDateString('en-US', { timeZone: timezone })})`).join('\n')
      : 'No tasks with upcoming due dates.';

    // Build participant availability text from additional_participants
    let participantAvailabilityText = '';
    if (enrichedAdditionalParticipants && Array.isArray(enrichedAdditionalParticipants) && enrichedAdditionalParticipants.length > 0) {
      const sections = enrichedAdditionalParticipants.map((p: { name: string; email: string; availability: { day_of_week: number; start_time: string; end_time: string }[]; busy_blocks: { title: string; start_at: string; end_at: string }[] }) => {
        const avail = p.availability.length > 0
          ? p.availability.map(s => `  ${dayNames[s.day_of_week]}: ${s.start_time} - ${s.end_time}`).join('\n')
          : '  Monday-Friday: 09:00 - 17:00 (default)';
        const busy = p.busy_blocks.length > 0
          ? p.busy_blocks.map(e => `  - ${e.title}: ${new Date(e.start_at).toLocaleString('en-US', { timeZone: timezone })} to ${new Date(e.end_at).toLocaleString('en-US', { timeZone: timezone })}`).join('\n')
          : '  No events scheduled.';
        return `${p.name} (${p.email}):\n  Availability:\n${avail}\n  Busy blocks:\n${busy}`;
      });
      participantAvailabilityText = `Additional participants' schedules (MUST find times that work for ALL):\n\n${sections.join('\n\n')}`;
    }

    const timezoneOffset = getTimezoneOffset(timezone);

    // --- FIX 4: Pre-resolve relative date terms (tomorrow, today, next Monday) ---
    let resolvedDateStr: string | null = null;
    const dateHintForResolution = inputDateHint || custom_instruction;
    if (dateHintForResolution) {
      const hintLower = dateHintForResolution.toLowerCase();
      const nowInTz = new Date(new Date().toLocaleString('en-US', { timeZone: timezone }));
      
      if (/\btomorrow\b/.test(hintLower)) {
        const tomorrow = new Date(nowInTz);
        tomorrow.setDate(tomorrow.getDate() + 1);
        resolvedDateStr = tomorrow.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        console.log(`Resolved "tomorrow" to: ${resolvedDateStr}`);
      } else if (/\btoday\b/.test(hintLower)) {
        resolvedDateStr = nowInTz.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        console.log(`Resolved "today" to: ${resolvedDateStr}`);
      } else {
        const nextDayMatch = hintLower.match(/\bnext\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
        if (nextDayMatch) {
          const targetDayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
          const targetDayIdx = targetDayNames.indexOf(nextDayMatch[1]);
          if (targetDayIdx >= 0) {
            const d = new Date(nowInTz);
            const currentDay = d.getDay();
            let daysToAdd = targetDayIdx - currentDay;
            if (daysToAdd <= 0) daysToAdd += 7;
            d.setDate(d.getDate() + daysToAdd);
            resolvedDateStr = d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
            console.log(`Resolved "next ${nextDayMatch[1]}" to: ${resolvedDateStr}`);
          }
        }
      }
    }

    const templateVars: Record<string, string> = {
      currentDateTime: new Date().toLocaleString('en-US', { timeZone: timezone }),
      timezone,
      timezoneOffset,
      defaultDuration: String(defaultDuration),
      contactName: relationship.name,
      contactCompany: relationship.company || 'Unknown',
      contactEmail: relationship.email || 'Not provided',
      contactType: relationship.type,
      availability: availabilityText,
      busyBlocks: busyBlocksText,
      tasks: tasksText,
      participantAvailability: participantAvailabilityText,
      customPreferences: customPreferences ? `User's meeting preferences:\n${customPreferences}` : '',
      customInstruction: custom_instruction
        ? `Special instruction for this meeting:\n${custom_instruction}${resolvedDateStr ? `\nIMPORTANT: The resolved date for this meeting is ${resolvedDateStr}. You MUST use this exact date.` : ''}`
        : (resolvedDateStr ? `Special instruction for this meeting:\nIMPORTANT: The resolved date for this meeting is ${resolvedDateStr}. You MUST use this exact date.` : ''),
      emailContext: email_context ? `Email thread context:\n${email_context}` : '',
      timezoneWarning: timezoneIsDefault ? '\n\nWARNING: The user has NOT configured their timezone. Defaulting to America/New_York. If the user mentions a different timezone or city, use that timezone instead.' : '',
      schedulingIntent: intentMode,
      intentGuidance: INTENT_GUIDANCE[intentMode],
    };

    // Build system prompt, then prepend channel-specific instructions if configured
    let systemPrompt = buildSystemPrompt(agentSystemPromptTemplate, templateVars);
    if (channelConfig?.system_prompt_prepend) {
      systemPrompt = channelConfig.system_prompt_prepend + '\n\n' + systemPrompt;
    }

    // Call AI
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      const fallbackSlot = getNextWeekday10AM(timezone);
      return new Response(
        JSON.stringify({
          result: `I couldn't access the AI to find optimal times. Here's a default suggestion: ${fallbackSlot.label}`,
          proposedSlots: [fallbackSlot],
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userMessage = email_context
      ? email_context
      : `Find the best meeting time(s) with ${relationship.name} in the next 2 weeks.`;

    const aiBody: Record<string, unknown> = {
      model: agentModel,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
    };
    if (agentMaxTokens) aiBody.max_tokens = agentMaxTokens;
    if (agentTemperature !== undefined) aiBody.temperature = agentTemperature;

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(aiBody),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded, please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: 'AI credits exhausted. Please add funds in your workspace settings.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const fallbackSlot = getNextWeekday10AM(timezone);
      return new Response(
        JSON.stringify({
          result: `AI unavailable. Default suggestion: ${fallbackSlot.label}`,
          proposedSlots: [fallbackSlot],
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const aiData = await aiResponse.json();
    const aiText = aiData.choices?.[0]?.message?.content || '';

    let proposedSlots: ProposedSlot[] = [];
    const slotsMatch = aiText.match(/<slots>\s*([\s\S]*?)\s*<\/slots>/);
    if (slotsMatch) {
      try {
        proposedSlots = JSON.parse(slotsMatch[1]);
      } catch {
        console.error('Failed to parse AI slots JSON');
      }
    }

    // Validate and correct timezone offsets in proposed slots
    if (proposedSlots.length > 0) {
      proposedSlots = normalizeSlotTimezones(proposedSlots, timezone, defaultDuration);
    }

    // === DATE HINT FORCE-CORRECTION (robust, no intermediate Date math) ===
    const dateHintFromInput = inputDateHint || (custom_instruction?.match(/requested this time:\s*"([^"]+)"/)?.[1]);
    if (dateHintFromInput && proposedSlots.length > 0) {
      try {
        const explicitTime = extractExplicitTime(dateHintFromInput);
        if (explicitTime) {
          const slot = proposedSlots[0];
          const startDate = new Date(slot.start_at);
          if (!isNaN(startDate.getTime())) {
            const localHour = parseInt(
              new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: '2-digit', hour12: false }).format(startDate),
              10
            );
            if (localHour !== explicitTime.hour) {
              console.log(`Date hint force-correction: hint=${explicitTime.hour}:${String(explicitTime.minute).padStart(2,'0')}, slot=${localHour}:00 in ${timezone}. Rebuilding with buildISOWithTimezone.`);
              // Extract date components in the user's timezone
              const fmt = new Intl.DateTimeFormat('en-US', {
                timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour12: false,
              });
              const parts = fmt.formatToParts(startDate);
              const get = (type: string) => parseInt(parts.find(p => p.type === type)?.value || '0', 10);
              const year = get('year'), month = get('month'), day = get('day');

              // Build correct ISO directly — no Date constructor involved
              const { iso: correctedISO } = buildISOWithTimezone(year, month, day, explicitTime.hour, explicitTime.minute, timezone);
              const correctedStart = new Date(correctedISO);
              const origDurationMs = new Date(slot.end_at).getTime() - startDate.getTime();
              // Use extracted duration_minutes if available, then original slot duration, then default
              const extractedDurationMs = reqBody.duration_minutes ? reqBody.duration_minutes * 60000 : 0;
              const durationMs = extractedDurationMs > 0 ? extractedDurationMs : (origDurationMs > 0 ? origDurationMs : defaultDuration * 60000);
              const { iso: correctedEndISO } = buildISOWithTimezone(
                year, month, day,
                explicitTime.hour + Math.floor((explicitTime.minute + durationMs / 60000) / 60),
                (explicitTime.minute + Math.round(durationMs / 60000)) % 60,
                timezone
              );

              const displayHour = explicitTime.hour > 12 ? explicitTime.hour - 12 : (explicitTime.hour || 12);
              const displayAmPm = explicitTime.hour >= 12 ? 'PM' : 'AM';

              proposedSlots[0] = {
                ...slot,
                start_at: correctedISO,
                end_at: correctedEndISO,
                label: slot.label.replace(/\d{1,2}:\d{2}\s*(AM|PM)/i, `${displayHour}:${String(explicitTime.minute).padStart(2,'0')} ${displayAmPm}`),
              };
              console.log(`Force-corrected slot: ${correctedISO} (was ${slot.start_at})`);
            }
          }
        }
      } catch (err) {
        console.error('Date hint force-correction failed:', err);
      }
    }

    // --- FIX 4b: Post-AI date validation against resolvedDateStr ---
    if (resolvedDateStr && proposedSlots.length > 0) {
      try {
        // Parse the resolved date to get year/month/day
        const resolvedDate = new Date(resolvedDateStr);
        if (!isNaN(resolvedDate.getTime())) {
          const resolvedYear = resolvedDate.getFullYear();
          const resolvedMonth = resolvedDate.getMonth() + 1;
          const resolvedDay = resolvedDate.getDate();

          const slot = proposedSlots[0];
          const slotDate = new Date(slot.start_at);
          if (!isNaN(slotDate.getTime())) {
            const fmt = new Intl.DateTimeFormat('en-US', {
              timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
            });
            const parts = fmt.formatToParts(slotDate);
            const get = (type: string) => parseInt(parts.find(p => p.type === type)?.value || '0', 10);
            const slotYear = get('year'), slotMonth = get('month'), slotDay = get('day');
            const slotHour = get('hour'), slotMinute = get('minute');

            if (slotYear !== resolvedYear || slotMonth !== resolvedMonth || slotDay !== resolvedDay) {
              console.log(`Date force-correction: AI chose ${slotYear}-${slotMonth}-${slotDay} but resolved date is ${resolvedYear}-${resolvedMonth}-${resolvedDay}. Correcting date.`);
              const { iso: correctedISO } = buildISOWithTimezone(resolvedYear, resolvedMonth, resolvedDay, slotHour, slotMinute, timezone);
              const origDurationMs = new Date(slot.end_at).getTime() - slotDate.getTime();
              const durationMs = origDurationMs > 0 ? origDurationMs : defaultDuration * 60000;
              const endMinutes = slotHour * 60 + slotMinute + Math.round(durationMs / 60000);
              const { iso: correctedEndISO } = buildISOWithTimezone(resolvedYear, resolvedMonth, resolvedDay, Math.floor(endMinutes / 60), endMinutes % 60, timezone);

              // Update the label's date portion
              const newDateLabel = new Date(correctedISO).toLocaleDateString('en-US', { timeZone: timezone, weekday: 'short', month: 'short', day: 'numeric' });
              const labelDatePattern = /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+\w+\s+\d{1,2}\b/;
              const correctedLabel = labelDatePattern.test(slot.label) ? slot.label.replace(labelDatePattern, newDateLabel) : slot.label;

              proposedSlots[0] = { ...slot, start_at: correctedISO, end_at: correctedEndISO, label: correctedLabel };
              console.log(`Date force-corrected: ${correctedISO} (was ${slot.start_at})`);
            }
          }
        }
      } catch (err) {
        console.error('Post-AI date validation failed:', err);
      }
    }

    const resultText = aiText.replace(/<slots>[\s\S]*?<\/slots>/, '').trim();

    if (proposedSlots.length === 0) {
      proposedSlots = [getNextWeekday10AM(timezone)];
    }

    // Extract meeting title from the first slot if the AI provided one
    const meetingTitle = proposedSlots[0]?.title || null;

    // === CC / raw_message email fallback when no participants resolved ===
    let ccResolvedEmails: { user_id: string | null; full_name: string; email: string; source: 'profile' | 'relationship' }[] = [];
    if (resolvedParticipantProfiles.length === 0 && raw_message) {
      const ccEmails = extractEmailAddresses(raw_message).filter(e => e !== profile.email?.toLowerCase());
      if (ccEmails.length > 0) {
        console.log('Falling back to CC/raw_message email resolution:', ccEmails);
        ccResolvedEmails = await resolveParticipantsByEmail(supabase, ccEmails, profile.company_id, effectiveUserId);
        console.log(`CC email resolution: ${ccResolvedEmails.length}/${ccEmails.length} resolved`);
      }
    }

    // Self-contained auto-book: create calendar event if intent is auto_book
    // --- FIX 3: Simplified gate — just need intent + slots. No allInternal requirement. ---
    // unresolvedExternalEmails is populated in the email-header resolution block above

    if (intentMode === 'auto_book' && proposedSlots.length > 0) {
      const slot = proposedSlots[0];
      const attendeeIds = [effectiveUserId, ...resolvedParticipantProfiles.map(p => p.user_id)];
      const attendeeEmails = [
        profile.email, 
        ...resolvedParticipantProfiles.map(p => p.email),
        ...ccResolvedEmails.map(p => p.email),
        ...unresolvedExternalEmails,
      ].filter(Boolean);
      const attendeeNames = [
        profile.full_name || 'You', 
        ...resolvedParticipantProfiles.map(p => p.full_name),
        ...ccResolvedEmails.map(p => p.full_name),
      ];
      // Prefer user's explicitly stated title over AI-generated slot title
      const finalTitle = reqBody.title || meetingTitle || (attendeeNames.length > 1 ? `Meeting with ${attendeeNames.slice(1).join(', ')}` : `Meeting`);

      const { error: eventError } = await supabase.from('calendar_events').insert({
        company_id: profile.company_id,
        created_by: effectiveUserId,
        title: finalTitle,
        start_at: slot.start_at,
        end_at: slot.end_at,
        event_type: 'company',
        attendees: attendeeIds,
        attendee_emails: attendeeEmails,
        notes: 'Booked by Abi.',
      });

      if (!eventError) {
        // Get the created event ID for participant records and notifications
        const { data: createdEvent } = await supabase
          .from('calendar_events')
          .select('id')
          .eq('company_id', profile.company_id)
          .eq('created_by', effectiveUserId)
          .eq('start_at', slot.start_at)
          .eq('title', finalTitle)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        const eventId = createdEvent?.id;

        for (const uid of attendeeIds) {
          await createGoogleCalendarEvent(supabase, uid, profile.company_id, {
            title: finalTitle,
            start_at: slot.start_at,
            end_at: slot.end_at,
            attendeeEmails: attendeeEmails as string[],
            notes: 'Booked by Abi.',
          });
        }

        // Insert calendar_event_participants and create in-app notifications for other attendees
        if (eventId) {
          for (let i = 0; i < attendeeIds.length; i++) {
            const uid = attendeeIds[i];
            const email = attendeeEmails[i] || '';
            const name = attendeeNames[i] || '';
            await supabase.from('calendar_event_participants').insert({
              event_id: eventId,
              company_id: profile.company_id,
              user_id: uid,
              email,
              name,
              is_organizer: uid === effectiveUserId,
              status: uid === effectiveUserId ? 'accepted' : 'pending',
            }).then(() => {}).catch(() => {});

            // Notify non-organizer internal attendees
            if (uid !== effectiveUserId) {
              await supabase.from('notifications').insert({
                user_id: uid,
                title: `New meeting: ${finalTitle}`,
                content: `${profile.full_name || 'Someone'} scheduled "${finalTitle}" on ${slot.label}.`,
                type: 'calendar',
                reference_type: 'calendar_event',
                reference_id: eventId,
              }).then(() => {}).catch(() => {});
            }
          }
        }

        console.log('Auto-booked meeting for', attendeeNames.join(', '), 'at', slot.label);

        return new Response(
          JSON.stringify({
            result: `Meeting booked for ${attendeeNames.join(', ')} on ${slot.label}. The event has been added to everyone's calendar.`,
            proposedSlots,
            meetingTitle: finalTitle,
            booked: true,
            bookedSlot: slot,
            attendeeNames,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } else {
        console.error('Failed to create calendar event:', eventError);
      }
    }

    return new Response(
      JSON.stringify({ result: resultText, proposedSlots, meetingTitle: reqBody.title || meetingTitle }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Scheduling agent error:', errorMessage);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
