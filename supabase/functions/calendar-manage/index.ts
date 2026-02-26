import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createGoogleCalendarEvent } from '../_shared/scheduling-utils.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// ─── AI Extraction (Smart Tool Agent) ───────────────────────────────

interface ExtractedCalendarAction {
  action: 'search' | 'reschedule' | 'cancel';
  search_query?: string;
  participant_name?: string;
  new_start_at?: string;
  new_end_at?: string;
  date_range_start?: string;
  date_range_end?: string;
}

async function extractCalendarAction(
  rawMessage: string,
  intentHint: string,
  userContext: string,
  agentConfig?: { model?: string; system_prompt?: string; temperature?: string },
): Promise<ExtractedCalendarAction> {
  const apiKey = Deno.env.get('LOVABLE_API_KEY');
  if (!apiKey) throw new Error('LOVABLE_API_KEY not configured');

  const model = agentConfig?.model || 'google/gemini-2.5-flash-lite';
  const now = new Date().toISOString();

  const systemPrompt = agentConfig?.system_prompt || `You are a calendar action extractor. Given a user message, extract the calendar management action.
Current UTC time: ${now}
User context: ${userContext || 'none'}
Intent hint: ${intentHint || 'none'}

Extract one of these actions: search, reschedule, cancel.
For reschedule: extract the meeting title/keyword and the new start time as ISO 8601. Only set new_end_at if the user explicitly requests a different duration (e.g. "make it 2 hours"). If the user just says "move to 3pm" or "reschedule to tomorrow at 10am", leave new_end_at empty so the original duration is preserved.
For cancel: extract the meeting title/keyword.
For search: extract query terms, participant name, and date range.
Always resolve relative dates (tomorrow, next week, etc.) to absolute ISO 8601 using the current time and user context.`;

  const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: rawMessage },
      ],
      tools: [{
        type: 'function',
        function: {
          name: 'extract_calendar_action',
          description: 'Extract calendar management action from user message',
          parameters: {
            type: 'object',
            properties: {
              action: { type: 'string', enum: ['search', 'reschedule', 'cancel'] },
              search_query: { type: 'string', description: 'Meeting title or keyword to find' },
              participant_name: { type: 'string', description: 'Name of participant' },
              new_start_at: { type: 'string', description: 'New start time ISO 8601 (for reschedule)' },
              new_end_at: { type: 'string', description: 'New end time ISO 8601 (for reschedule)' },
              date_range_start: { type: 'string', description: 'Search range start ISO 8601' },
              date_range_end: { type: 'string', description: 'Search range end ISO 8601' },
            },
            required: ['action'],
            additionalProperties: false,
          },
        },
      }],
      tool_choice: { type: 'function', function: { name: 'extract_calendar_action' } },
      temperature: agentConfig?.temperature ? parseFloat(agentConfig.temperature) : 0.1,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error('AI extraction failed:', response.status, errText);
    throw new Error(`AI extraction failed: ${response.status}`);
  }

  const data = await response.json();
  const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
  if (!toolCall?.function?.arguments) {
    throw new Error('AI did not return a valid tool call');
  }

  const extracted = JSON.parse(toolCall.function.arguments) as ExtractedCalendarAction;
  console.log('AI extracted calendar action:', JSON.stringify(extracted));
  return extracted;
}

/** Auto-resolve event_id by searching for matching events */
async function resolveEventId(
  supabase: any,
  companyId: string,
  searchQuery?: string,
  participantName?: string,
  dateHint?: string,
): Promise<string | null> {
  let query = supabase
    .from('calendar_events')
    .select('id, title, start_at')
    .eq('company_id', companyId)
    .order('start_at', { ascending: false })
    .limit(10);

  if (searchQuery) {
    query = query.ilike('title', `%${searchQuery}%`);
  }
  if (dateHint) {
    // Search within ±2 days of the hint date
    const hintDate = new Date(dateHint);
    const rangeStart = new Date(hintDate.getTime() - 2 * 86400000).toISOString();
    const rangeEnd = new Date(hintDate.getTime() + 2 * 86400000).toISOString();
    query = query.gte('start_at', rangeStart).lte('start_at', rangeEnd);
  }

  const { data: events } = await query;
  if (!events || events.length === 0) return null;

  // Return the best match (first result since we ordered by recency)
  console.log(`Resolved event_id: ${events[0].id} ("${events[0].title}")`);
  return events[0].id;
}

// ─── Google Calendar helpers ────────────────────────────────────────

/** Refresh Google OAuth token if needed, return valid access token or null */
async function getGoogleAccessToken(supabase: any, userId: string, companyId: string): Promise<string | null> {
  const { data: tokenData } = await supabase
    .from('company_oauth_tokens')
    .select('*')
    .eq('company_id', companyId)
    .eq('provider', 'google_calendar')
    .eq('user_id', userId)
    .maybeSingle();

  if (!tokenData) return null;

  let accessToken = tokenData.access_token;
  const fiveMinutesFromNow = new Date(Date.now() + 5 * 60 * 1000);
  if (tokenData.expires_at && new Date(tokenData.expires_at) < fiveMinutesFromNow && tokenData.refresh_token) {
    const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: Deno.env.get('GOOGLE_CLIENT_ID')!,
        client_secret: Deno.env.get('GOOGLE_CLIENT_SECRET')!,
        refresh_token: tokenData.refresh_token,
        grant_type: 'refresh_token',
      }),
    });
    if (refreshRes.ok) {
      const newTokens = await refreshRes.json();
      accessToken = newTokens.access_token;
      const expiresAt = newTokens.expires_in
        ? new Date(Date.now() + newTokens.expires_in * 1000).toISOString()
        : null;
      await supabase.from('company_oauth_tokens')
        .update({ access_token: accessToken, expires_at: expiresAt })
        .eq('id', tokenData.id);
    }
  }
  return accessToken || null;
}

/** Delete a Google Calendar event by its Google event ID */
async function deleteGoogleCalendarEvent(accessToken: string, googleEventId: string): Promise<boolean> {
  try {
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${googleEventId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok || res.status === 204 || res.status === 410) {
      console.log('Google Calendar event deleted:', googleEventId);
      return true;
    }
    console.error('Failed to delete Google Calendar event:', res.status, await res.text());
    return false;
  } catch (err) {
    console.error('deleteGoogleCalendarEvent error:', err);
    return false;
  }
}

/** Update a Google Calendar event */
async function updateGoogleCalendarEvent(
  accessToken: string,
  googleEventId: string,
  updates: { start_at?: string; end_at?: string },
): Promise<boolean> {
  try {
    const payload: Record<string, unknown> = {};
    if (updates.start_at) payload.start = { dateTime: updates.start_at };
    if (updates.end_at) payload.end = { dateTime: updates.end_at };

    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${googleEventId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      console.log('Google Calendar event updated:', googleEventId);
      return true;
    }
    console.error('Failed to update Google Calendar event:', res.status, await res.text());
    return false;
  } catch (err) {
    console.error('updateGoogleCalendarEvent error:', err);
    return false;
  }
}

// ─── Main handler ───────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const body = await req.json();
    let {
      company_id, action, event_id, search_query, participant_name,
      new_start_at, new_end_at, date_range_start, date_range_end, user_id,
    } = body;

    // Smart Tool Agent: if no explicit action but raw_message present, use AI extraction
    const { raw_message, user_context, intent_hint, agent_config } = body;

    if (!action && raw_message) {
      console.log('No explicit action — using AI extraction from raw_message');
      try {
        const extracted = await extractCalendarAction(raw_message, intent_hint || '', user_context || '', agent_config);
        action = extracted.action;
        search_query = search_query || extracted.search_query;
        participant_name = participant_name || extracted.participant_name;
        new_start_at = new_start_at || extracted.new_start_at;
        new_end_at = new_end_at || extracted.new_end_at;
        date_range_start = date_range_start || extracted.date_range_start;
        date_range_end = date_range_end || extracted.date_range_end;
      } catch (extractErr) {
        console.error('AI extraction failed:', extractErr);
        return new Response(JSON.stringify({
          error: `Failed to extract calendar action from message: ${extractErr instanceof Error ? extractErr.message : 'Unknown error'}`,
        }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    if (!company_id) {
      return new Response(JSON.stringify({ error: 'company_id required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Auto-resolve event_id for reschedule/cancel if not provided
    if ((action === 'reschedule' || action === 'cancel') && !event_id) {
      console.log('No event_id — auto-resolving from search');
      const resolved = await resolveEventId(supabase, company_id, search_query, participant_name, new_start_at || date_range_start);
      if (!resolved) {
        return new Response(JSON.stringify({
          error: `Could not find a matching event to ${action}. Search: "${search_query || ''}"`,
          action,
          resolved: false,
        }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      event_id = resolved;
    }

    switch (action) {
      case 'search': {
        let query = supabase
          .from('calendar_events')
          .select('id, title, start_at, end_at, location, attendees, attendee_emails, notes, event_type')
          .eq('company_id', company_id)
          .order('start_at', { ascending: true })
          .limit(20);

        if (date_range_start) query = query.gte('start_at', date_range_start);
        if (date_range_end) query = query.lte('start_at', date_range_end);
        if (search_query) query = query.ilike('title', `%${search_query}%`);

        const { data: events, error } = await query;
        if (error) throw error;

        let filtered = events || [];
        if (participant_name) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('user_id, email, full_name')
            .eq('company_id', company_id)
            .ilike('full_name', `%${participant_name}%`)
            .limit(1)
            .maybeSingle();

          if (profile) {
            filtered = filtered.filter((e: any) =>
              (e.attendees || []).includes(profile.user_id) ||
              (e.attendee_emails || []).some((email: string) =>
                email.toLowerCase() === profile.email.toLowerCase()
              ) ||
              e.title.toLowerCase().includes(participant_name.toLowerCase())
            );
          } else {
            const { data: rel } = await supabase
              .from('user_relationships')
              .select('name, email')
              .eq('company_id', company_id)
              .ilike('name', `%${participant_name}%`)
              .limit(1)
              .maybeSingle();

            if (rel) {
              filtered = filtered.filter((e: any) =>
                e.title.toLowerCase().includes(participant_name.toLowerCase()) ||
                (rel.email && (e.attendee_emails || []).some((email: string) =>
                  email.toLowerCase() === rel.email!.toLowerCase()
                ))
              );
            } else {
              filtered = filtered.filter((e: any) =>
                e.title.toLowerCase().includes(participant_name.toLowerCase())
              );
            }
          }
        }

        return new Response(JSON.stringify({
          action: 'search',
          events: filtered.map((e: any) => ({
            id: e.id, title: e.title, start_at: e.start_at, end_at: e.end_at, location: e.location,
          })),
          count: filtered.length,
          result: filtered.length > 0
            ? `Found ${filtered.length} matching event(s): ${filtered.map((e: any) => `"${e.title}" on ${new Date(e.start_at).toLocaleDateString()}`).join(', ')}`
            : `No matching events found${participant_name ? ` with ${participant_name}` : ''}.`,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'reschedule': {
        if (!event_id) {
          return new Response(JSON.stringify({ error: 'event_id required for reschedule' }), {
            status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const updateData: Record<string, string> = {};
        if (new_start_at) updateData.start_at = new_start_at;
        if (new_end_at) updateData.end_at = new_end_at;

        if (Object.keys(updateData).length === 0) {
          return new Response(JSON.stringify({ error: 'new_start_at or new_end_at required' }), {
            status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const { data: existing } = await supabase
          .from('calendar_events')
          .select('title, start_at, end_at, created_by, id')
          .eq('id', event_id)
          .single();

        // Preserve original duration when rescheduling (unless user explicitly set new_end_at)
        if (new_start_at && existing?.start_at && existing?.end_at && !new_end_at) {
          const originalDurationMs = new Date(existing.end_at).getTime() - new Date(existing.start_at).getTime();
          if (originalDurationMs > 0) {
            updateData.end_at = new Date(new Date(new_start_at).getTime() + originalDurationMs).toISOString();
          }
        }

        const { error } = await supabase
          .from('calendar_events')
          .update(updateData)
          .eq('id', event_id)
          .eq('company_id', company_id);

        if (error) throw error;

        // Sync to Google Calendar
        const rescheduleUserId = user_id || existing?.created_by;
        if (rescheduleUserId) {
          try {
            const accessToken = await getGoogleAccessToken(supabase, rescheduleUserId, company_id);
            if (accessToken) {
              const isGoogleEvent = typeof event_id === 'string' && event_id.startsWith('google_');
              const googleEventId = isGoogleEvent ? event_id.replace('google_', '') : null;
              if (googleEventId) {
                await updateGoogleCalendarEvent(accessToken, googleEventId, { start_at: new_start_at, end_at: new_end_at });
              }
            }
          } catch (syncErr) {
            console.error('Google Calendar reschedule sync failed (non-fatal):', syncErr);
          }
        }

        return new Response(JSON.stringify({
          action: 'reschedule',
          event_id,
          updated: true,
          result: `Rescheduled "${existing?.title || 'event'}" from ${existing?.start_at ? new Date(existing.start_at).toLocaleString() : 'unknown'} to ${new Date(new_start_at || new_end_at).toLocaleString()}.`,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'cancel': {
        if (!event_id) {
          return new Response(JSON.stringify({ error: 'event_id required for cancel' }), {
            status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const { data: existing } = await supabase
          .from('calendar_events')
          .select('title, start_at, created_by, id')
          .eq('id', event_id)
          .single();

        const cancelUserId = user_id || existing?.created_by;
        if (cancelUserId) {
          try {
            const accessToken = await getGoogleAccessToken(supabase, cancelUserId, company_id);
            if (accessToken) {
              const isGoogleEvent = typeof event_id === 'string' && event_id.startsWith('google_');
              const googleEventId = isGoogleEvent ? event_id.replace('google_', '') : null;
              if (googleEventId) {
                await deleteGoogleCalendarEvent(accessToken, googleEventId);
              }
            }
          } catch (syncErr) {
            console.error('Google Calendar cancel sync failed (non-fatal):', syncErr);
          }
        }

        const { error } = await supabase
          .from('calendar_events')
          .delete()
          .eq('id', event_id)
          .eq('company_id', company_id);

        if (error) throw error;

        return new Response(JSON.stringify({
          action: 'cancel',
          event_id,
          deleted: true,
          result: `Cancelled "${existing?.title || 'event'}" that was scheduled for ${existing?.start_at ? new Date(existing.start_at).toLocaleString() : 'unknown'}.`,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      default:
        return new Response(JSON.stringify({ error: `Unknown action: ${action}. Use "search", "reschedule", or "cancel".` }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
  } catch (e) {
    console.error('calendar-manage error:', e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
