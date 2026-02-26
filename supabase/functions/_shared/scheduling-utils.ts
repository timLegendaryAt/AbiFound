import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/** Extract participant names from text using AI */
export async function extractParticipantNames(textBody: string, senderName: string): Promise<string[]> {
  const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
  if (!LOVABLE_API_KEY) return [];

  try {
    const res = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-lite',
        messages: [
          { role: 'system', content: 'Extract the names of people the sender wants to include in a meeting. Do NOT include the sender themselves. Return only first names or full names mentioned.' },
          { role: 'user', content: `Sender: ${senderName}\n\nEmail: ${textBody.substring(0, 500)}` },
        ],
        tools: [{
          type: 'function',
          function: {
            name: 'extract_participants',
            description: 'Extract participant names from the email',
            parameters: {
              type: 'object',
              properties: { names: { type: 'array', items: { type: 'string' }, description: 'Names of people to include in the meeting (not the sender)' } },
              required: ['names'],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: 'function', function: { name: 'extract_participants' } },
      }),
    });

    if (!res.ok) return [];
    const data = await res.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      const parsed = JSON.parse(toolCall.function.arguments);
      return parsed.names || [];
    }
  } catch (err) {
    console.error('Failed to extract participant names:', err);
  }
  return [];
}

/** Resolve participant names to profiles within the same company */
export async function resolveParticipants(
  supabase: any,
  names: string[],
  companyId: string,
  excludeUserId: string | null,
): Promise<{ user_id: string; full_name: string; email: string }[]> {
  const resolved: { user_id: string; full_name: string; email: string }[] = [];

  for (const name of names) {
    const { data } = await supabase
      .from('profiles')
      .select('user_id, full_name, email')
      .eq('company_id', companyId)
      .ilike('full_name', `%${name}%`)
      .limit(1)
      .single();
    if (data && data.user_id !== excludeUserId) {
      resolved.push(data);
    }
  }
  return resolved;
}

/** Fetch availability and busy blocks for a user */
export async function fetchUserScheduleData(
  supabase: any,
  userId: string,
  companyId: string,
  nowISO: string,
  twoWeeksISO: string,
): Promise<{ availability: any[]; busy_blocks: any[] }> {
  const [availResult, eventsResult] = await Promise.all([
    supabase
      .from('user_availability_slots')
      .select('day_of_week, start_time, end_time')
      .eq('user_id', userId)
      .eq('is_enabled', true),
    supabase
      .from('calendar_events')
      .select('title, start_at, end_at')
      .eq('company_id', companyId)
      .or(`created_by.eq.${userId},attendees.cs.{${userId}}`)
      .gte('start_at', nowISO)
      .lte('start_at', twoWeeksISO)
      .order('start_at'),
  ]);
  return {
    availability: availResult.data || [],
    busy_blocks: (eventsResult.data || []),
  };
}

/** Create a Google Calendar event using the company's stored OAuth token (fails silently if no token) */
export async function createGoogleCalendarEvent(
  supabase: any,
  userId: string,
  companyId: string,
  event: { title: string; start_at: string; end_at: string; attendeeEmails: string[]; notes?: string }
): Promise<void> {
  try {
    const { data: tokenData } = await supabase
      .from('company_oauth_tokens')
      .select('*')
      .eq('company_id', companyId)
      .eq('provider', 'google_calendar')
      .eq('user_id', userId)
      .maybeSingle();

    if (!tokenData) {
      console.log('No Google Calendar token for user — skipping Google sync');
      return;
    }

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

    if (!accessToken) return;

    const payload: Record<string, unknown> = {
      summary: event.title,
      description: event.notes || undefined,
      start: { dateTime: event.start_at },
      end: { dateTime: event.end_at },
    };
    if (event.attendeeEmails.length > 0) {
      payload.attendees = event.attendeeEmails.map(email => ({ email }));
    }

    const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      console.log('Google Calendar event created for user', userId);
    } else {
      const errText = await res.text();
      console.error('Failed to create Google Calendar event:', errText);
    }
  } catch (err) {
    console.error('createGoogleCalendarEvent error:', err);
  }
}

/** Build an ISO 8601 string with correct UTC offset for a given IANA timezone.
 *  Avoids intermediate Date objects — uses Intl.DateTimeFormat for offset only. */
export function buildISOWithTimezone(
  year: number, month: number, day: number,
  hour: number, minute: number,
  timezone: string,
): { iso: string; offset: string } {
  // Use a reference date near the target to get the correct offset (handles DST)
  const refDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'longOffset',
    });
    const parts = fmt.formatToParts(refDate);
    const tzPart = parts.find(p => p.type === 'timeZoneName')?.value || '';
    // tzPart looks like "GMT-08:00" or "GMT+05:30" or "GMT" (for UTC)
    let offset = '+00:00';
    const m = tzPart.match(/GMT([+-]\d{2}:\d{2})/);
    if (m) {
      offset = m[1];
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    const iso = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00${offset}`;
    return { iso, offset };
  } catch {
    const pad = (n: number) => String(n).padStart(2, '0');
    return { iso: `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00+00:00`, offset: '+00:00' };
  }
}

/** Extract email addresses from text (e.g. CC headers, raw message body) */
export function extractEmailAddresses(text: string): string[] {
  const emailRegex = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
  const matches = text.match(emailRegex) || [];
  // Deduplicate and lowercase
  return [...new Set(matches.map(e => e.toLowerCase()))];
}

/** Resolve participants by email against profiles and relationships */
export async function resolveParticipantsByEmail(
  supabase: any,
  emails: string[],
  companyId: string,
  excludeUserId: string | null,
): Promise<{ user_id: string | null; full_name: string; email: string; source: 'profile' | 'relationship' }[]> {
  const resolved: { user_id: string | null; full_name: string; email: string; source: 'profile' | 'relationship' }[] = [];
  const seen = new Set<string>();

  for (const email of emails) {
    if (seen.has(email)) continue;
    seen.add(email);

    // Try profiles first
    const { data: profileMatch } = await supabase
      .from('profiles')
      .select('user_id, full_name, email')
      .eq('company_id', companyId)
      .ilike('email', email)
      .limit(1)
      .maybeSingle();

    if (profileMatch && profileMatch.user_id !== excludeUserId) {
      resolved.push({ ...profileMatch, source: 'profile' as const });
      continue;
    }

    // Try relationships
    if (excludeUserId) {
      const { data: relMatch } = await supabase
        .from('user_relationships')
        .select('name, email')
        .eq('user_id', excludeUserId)
        .ilike('email', email)
        .limit(1)
        .maybeSingle();

      if (relMatch) {
        resolved.push({ user_id: null, full_name: relMatch.name, email: relMatch.email, source: 'relationship' as const });
      }
    }
  }
  return resolved;
}

/** Compute how many days into the future the scheduling agent should look,
 *  based on date_hint text. Defaults to 14, capped at 90. */
export function computeHorizonDays(dateHint: string | null | undefined, now: Date): number {
  if (!dateHint) return 14;
  const lower = dateHint.toLowerCase();

  // Month names → target mid-month
  const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  for (let i = 0; i < months.length; i++) {
    if (lower.includes(months[i]) || lower.includes(months[i].slice(0, 3))) {
      // Determine target year
      let targetYear = now.getFullYear();
      const targetMonth = i;
      // If the month is in the past this year, assume next year
      if (targetMonth < now.getMonth() || (targetMonth === now.getMonth() && now.getDate() > 20)) {
        targetYear++;
      }
      // "early" → day 7, "late" → day 23, default → day 15
      let targetDay = 15;
      if (/early|beginning|start of/.test(lower)) targetDay = 7;
      if (/late|end of/.test(lower)) targetDay = 23;
      const target = new Date(targetYear, targetMonth, targetDay);
      const days = Math.ceil((target.getTime() - now.getTime()) / 86400000);
      return Math.min(90, Math.max(14, days + 7));
    }
  }

  // "next month"
  if (/next month/.test(lower)) {
    const target = new Date(now.getFullYear(), now.getMonth() + 1, 15);
    const days = Math.ceil((target.getTime() - now.getTime()) / 86400000);
    return Math.min(90, Math.max(14, days + 7));
  }

  // "in N weeks"
  const weeksMatch = lower.match(/in\s+(\d+)\s+weeks?/);
  if (weeksMatch) {
    const days = parseInt(weeksMatch[1], 10) * 7;
    return Math.min(90, Math.max(14, days + 7));
  }

  return 14;
}

/** Strip quoted replies ("On ... wrote:") and email signatures from text */
export function stripQuotedReplies(text: string): string {
  // Remove "On <date> ... wrote:" blocks and everything after
  let cleaned = text.replace(/\r?\nOn\s.{5,80}\s+wrote:\s*\r?\n[\s\S]*/i, '');
  // Remove "---------- Forwarded message ----------" and after
  cleaned = cleaned.replace(/\r?\n-{3,}\s*Forwarded message\s*-{3,}[\s\S]*/i, '');
  // Remove common signature markers
  cleaned = cleaned.replace(/\r?\n--\s*\r?\n[\s\S]*/i, '');
  // Remove HTML-style blockquotes
  cleaned = cleaned.replace(/<blockquote[\s\S]*?<\/blockquote>/gi, '');
  // Remove lines starting with ">" (plain text quoting)
  cleaned = cleaned.replace(/^>.*$/gm, '');
  return cleaned.trim();
}

/** Extract an explicit time from text (e.g., "1pm", "at 3:30", "for 1pm today") */
export function extractExplicitTime(text: string): { hour: number; minute: number } | null {
  // Match patterns: "1pm", "1:30 pm", "at 1", "at 1pm", "for 1pm", "1 PM"
  const patterns = [
    /\b(?:at|for|@)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i,
    /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i,
    /\b(?:at|for|@)\s*(\d{1,2})(?::(\d{2}))?\b(?!\s*(?:am|pm|o'?clock))/i, // "at 1" without am/pm
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      let hour = parseInt(match[1], 10);
      const minute = match[2] ? parseInt(match[2], 10) : 0;
      const ampm = match[3]?.toUpperCase();

      if (ampm === 'PM' && hour !== 12) hour += 12;
      if (ampm === 'AM' && hour === 12) hour = 0;
      // For "at 1" without am/pm, assume PM if hour <= 7 (business hours heuristic)
      if (!ampm && hour >= 1 && hour <= 7) hour += 12;

      if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
        return { hour, minute };
      }
    }
  }
  return null;
}

/** Detect scheduling intent from natural language */
export function detectSchedulingIntent(text: string): {
  intent: 'suggest' | 'auto_book' | 'negotiate';
  dateHint: string | null;
} {
  // Strip quoted replies so we only analyze the fresh message
  const fresh = stripQuotedReplies(text);
  const lower = fresh.toLowerCase();

  // Check for negotiation keywords
  if (/\b(reschedule|alternative|another time|different time|doesn'?t work|won'?t work|can'?t make)\b/i.test(lower)) {
    return { intent: 'negotiate', dateHint: null };
  }

  // Check for auto_book intent
  const autoBookPatterns = /\b(just schedule|just book|book it|go ahead|schedule it|lock it in|set it up|make it happen|auto.?book)\b/i;
  const isAutoBook = autoBookPatterns.test(lower);

  // Check for specific date/time hints — expanded patterns
  const datePatterns = [
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{1,2}(?:st|nd|rd|th)?\b/i,
    /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/,
    /\b(?:at|for|@)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/i,
    /\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/i, // "1pm", "1:30pm"
    /\b(tomorrow|today|next\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i,
  ];

  let dateHint: string | null = null;
  for (const pattern of datePatterns) {
    const match = lower.match(pattern);
    if (match) {
      const idx = match.index || 0;
      dateHint = fresh.substring(Math.max(0, idx - 10), Math.min(fresh.length, idx + match[0].length + 20)).trim();
      break;
    }
  }

  if (isAutoBook || dateHint) {
    return { intent: 'auto_book', dateHint };
  }

  return { intent: 'suggest', dateHint: null };
}
