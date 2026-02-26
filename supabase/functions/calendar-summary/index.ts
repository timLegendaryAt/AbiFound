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

    const body = await req.json();
    const { company_id, user_id, date_query } = body;

    if (!company_id) {
      return new Response(JSON.stringify({ error: 'company_id required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Resolve date range from natural language using AI
    const dateRange = await resolveDateRange(date_query || 'this week');

    // Fetch calendar events
    const { data: events, error: eventsErr } = await supabase
      .from('calendar_events')
      .select('id, title, start_at, end_at, location, notes, attendees, attendee_emails, event_type, description')
      .eq('company_id', company_id)
      .gte('start_at', dateRange.start)
      .lte('start_at', dateRange.end)
      .order('start_at', { ascending: true });

    if (eventsErr) {
      console.error('Error fetching events:', eventsErr);
    }

    // Fetch tasks with due dates in range
    let tasks: any[] = [];
    if (user_id) {
      // Get user's projects first
      const { data: userProjects } = await supabase
        .from('workload_projects')
        .select('id, workload_areas!inner(company_id)')
        .eq('workload_areas.company_id', company_id);

      const projectIds = (userProjects || []).map((p: any) => p.id);

      if (projectIds.length > 0) {
        const { data: taskData } = await supabase
          .from('workload_tasks')
          .select('id, title, due_date, completed, priority_level, assigned_to')
          .in('project_id', projectIds)
          .not('due_date', 'is', null)
          .gte('due_date', dateRange.start)
          .lte('due_date', dateRange.end)
          .order('due_date', { ascending: true });
        tasks = taskData || [];
      }
    }

    // Build structured day-by-day summary
    const dayMap: Record<string, { events: any[]; tasks: any[] }> = {};

    for (const event of events || []) {
      const day = event.start_at.substring(0, 10);
      if (!dayMap[day]) dayMap[day] = { events: [], tasks: [] };
      dayMap[day].events.push({
        id: event.id,
        title: event.title,
        start_at: event.start_at,
        end_at: event.end_at,
        location: event.location,
        description: event.description,
        attendee_count: (event.attendees || []).length,
      });
    }

    for (const task of tasks) {
      const day = task.due_date.substring(0, 10);
      if (!dayMap[day]) dayMap[day] = { events: [], tasks: [] };
      dayMap[day].tasks.push({
        id: task.id,
        title: task.title,
        completed: task.completed,
        priority: task.priority_level,
      });
    }

    // Sort days
    const sortedDays = Object.keys(dayMap).sort();
    const summary = sortedDays.map(day => ({
      date: day,
      day_of_week: new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long' }),
      events: dayMap[day].events,
      tasks: dayMap[day].tasks,
    }));

    const totalEvents = (events || []).length;
    const totalTasks = tasks.length;

    return new Response(JSON.stringify({
      date_range: dateRange,
      total_events: totalEvents,
      total_tasks: totalTasks,
      days: summary,
      result: `Found ${totalEvents} meeting${totalEvents !== 1 ? 's' : ''} and ${totalTasks} task${totalTasks !== 1 ? 's' : ''} between ${dateRange.start.substring(0, 10)} and ${dateRange.end.substring(0, 10)}.`,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('calendar-summary error:', e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

async function resolveDateRange(query: string): Promise<{ start: string; end: string }> {
  const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
  const now = new Date();
  const nowISO = now.toISOString();

  if (!LOVABLE_API_KEY) {
    // Fallback: default to current week
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    return { start: weekStart.toISOString(), end: weekEnd.toISOString() };
  }

  try {
    const res = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-lite',
        messages: [
          {
            role: 'system',
            content: `You are a date resolver. Given a natural language date query and the current date/time, return the start and end ISO timestamps. Current time: ${nowISO}`,
          },
          { role: 'user', content: query },
        ],
        tools: [{
          type: 'function',
          function: {
            name: 'resolve_dates',
            description: 'Resolve a natural language date query to start/end timestamps',
            parameters: {
              type: 'object',
              properties: {
                start: { type: 'string', description: 'ISO 8601 start timestamp' },
                end: { type: 'string', description: 'ISO 8601 end timestamp' },
              },
              required: ['start', 'end'],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: 'function', function: { name: 'resolve_dates' } },
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
      if (toolCall?.function?.arguments) {
        const parsed = JSON.parse(toolCall.function.arguments);
        return { start: parsed.start, end: parsed.end };
      }
    }
  } catch (err) {
    console.error('Date resolution failed, using default:', err);
  }

  // Fallback
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);
  return { start: weekStart.toISOString(), end: weekEnd.toISOString() };
}
