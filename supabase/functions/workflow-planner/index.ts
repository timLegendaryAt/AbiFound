import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

/** Fetch rich user context for the planner prompt */
async function fetchUserContext(supabase: any, userId: string | null, companyId: string): Promise<string> {
  const sections: string[] = [];

  try {
    // 1. Profile
    if (userId) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, email, company_role, timezone')
        .eq('user_id', userId)
        .single();
      if (profile) {
        sections.push(`- User: ${profile.full_name || 'Unknown'} (${profile.email}), role: ${profile.company_role || 'member'}, timezone: ${profile.timezone || 'not set'}`);
      }
    }

    // 2. Company
    const { data: company } = await supabase
      .from('companies')
      .select('name, tier')
      .eq('id', companyId)
      .single();
    if (company) {
      sections.push(`- Company: ${company.name} (tier: ${company.tier})`);
    }

    // 3. Relationships (limit 50, ordered by priority)
    if (userId) {
      const { data: rels } = await supabase
        .from('user_relationships')
        .select('name, email, type, company')
        .eq('user_id', userId)
        .order('priority', { ascending: true })
        .limit(50);
      if (rels && rels.length > 0) {
        const relLines = rels.map((r: any) =>
          `- ${r.name}${r.email ? ` | ${r.email}` : ''}${r.type ? ` | ${r.type}` : ''}${r.company ? ` | ${r.company}` : ''}`
        );
        sections.push(`\nRelationships (name | email | type | company):\n${relLines.join('\n')}`);
      }
    }

    // 4. Today's & tomorrow's calendar
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const tomorrowEnd = new Date(todayStart);
    tomorrowEnd.setDate(tomorrowEnd.getDate() + 2);

    const { data: events } = await supabase
      .from('calendar_events')
      .select('title, start_at, end_at')
      .eq('company_id', companyId)
      .gte('start_at', todayStart.toISOString())
      .lte('start_at', tomorrowEnd.toISOString())
      .order('start_at')
      .limit(20);
    if (events && events.length > 0) {
      const eventLines = events.map((e: any) => {
        const start = new Date(e.start_at);
        const end = new Date(e.end_at);
        const fmt = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
        const dayLabel = start.toDateString() === now.toDateString() ? 'Today' : 'Tomorrow';
        return `- ${dayLabel} ${fmt(start)} - ${fmt(end)}: ${e.title}`;
      });
      sections.push(`\nCalendar (today & tomorrow):\n${eventLines.join('\n')}`);
    }

    // 5. Active tasks (limit 20, incomplete)
    const { data: tasks } = await supabase
      .from('workload_tasks')
      .select('title, due_date, priority_level, assigned_to, project_id')
      .eq('completed', false)
      .limit(20);
    if (tasks && tasks.length > 0) {
      const taskLines = tasks.map((t: any) => {
        const due = t.due_date ? new Date(t.due_date).toLocaleDateString() : 'no due date';
        return `- ${t.title} (due: ${due}, priority: ${t.priority_level || 'none'})`;
      });
      sections.push(`\nActive Tasks:\n${taskLines.join('\n')}`);
    }
  } catch (err) {
    console.error('Error fetching user context:', err);
  }

  if (sections.length === 0) return '';

  return `\nUSER CONTEXT (use this to understand who the user is and their current state):\n${sections.join('\n')}\n`;
}

/** Extract the last user message content from messages array */
function getLastUserMessage(messages: any[]): string {
  if (!messages || messages.length === 0) return '';
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'user') {
      return messages[i].content || '';
    }
  }
  return '';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  let userId: string | null = null;
  let company_id: string | null = null;

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const isServiceCall = token === serviceRoleKey;

    const body = await req.json();
    const { messages, company_id: bodyCompanyId, context: extraContext, trigger_source } = body;

    if (isServiceCall) {
      if (!bodyCompanyId) {
        return new Response(JSON.stringify({ error: 'company_id required for service calls' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      company_id = bodyCompanyId;
      userId = body.user_id || null;
    } else {
      const { data: claimsData, error: claimsError } = await supabaseAdmin.auth.getUser(token);
      if (claimsError || !claimsData?.user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      userId = claimsData.user.id;
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('company_id')
        .eq('user_id', claimsData.user.id)
        .single();
      if (!profile?.company_id) {
        return new Response(JSON.stringify({ error: 'No company found' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      company_id = profile.company_id;
    }

    // Fetch active orchestrator tools for this company
    const { data: tools, error: toolsErr } = await supabaseAdmin
      .from('orchestrator_tools')
      .select('*')
      .eq('company_id', company_id)
      .eq('is_active', true)
      .order('sort_order');

    if (toolsErr || !tools || tools.length === 0) {
      const emptyPlan = { summary: 'No tools available', requires_approval: false, steps: [] };
      await logPlannerRequest(supabaseAdmin, {
        company_id: company_id!,
        user_id: userId,
        trigger_source: trigger_source || 'chat',
        input_messages: messages,
        matched_gates: null,
        extra_context: extraContext,
        plan_output: emptyPlan,
        plan_summary: emptyPlan.summary,
        step_count: 0,
        duration_ms: Date.now() - startTime,
        error: null,
      });
      return new Response(JSON.stringify(emptyPlan), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch user context for enrichment
    const userContext = await fetchUserContext(supabaseAdmin, userId, company_id!);

    // Build tool descriptions for the planner — keep it simple, just name + description
    const toolDescriptions = tools.map((t: any, i: number) => ({
      index: i,
      name: t.name,
      description: t.description || '',
      approval_required: t.approval_required,
      disambiguation: t.disambiguation || '',
    }));

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // ===== SIMPLIFIED SYSTEM PROMPT =====
    // The planner is now a "traffic cop" — it routes to tools and sets sequence,
    // but does NOT try to parse detailed inputs. Each tool will handle that itself using the raw user message.
    const systemPrompt = `You are a workflow routing AI. Your ONLY job is to decide WHICH tools to call and in WHAT order. You do NOT need to parse detailed inputs — each tool will handle that itself using the raw user message.

CRITICAL: If the user's message is conversational (greetings, questions, opinions, brainstorming, general knowledge, drafting help, how things work), return an EMPTY steps array with a summary like "Conversational — no tools needed."

Only create steps when the user clearly wants to TAKE AN ACTION that requires one of the available tools.

Available tools:
${toolDescriptions.map((t: any) => `- "${t.name}" (index ${t.index}): ${t.description}
  Requires approval: ${t.approval_required}${t.disambiguation ? `\n  Rules: ${t.disambiguation}` : ''}`).join('\n\n')}

Virtual tools (always available, no edge function needed):
- "wait-for-response": Pauses the workflow until a human responds (e.g., an email reply).

${userContext}
${extraContext ? `Additional context:\n${extraContext}\n` : ''}

ROUTING EXAMPLES:

Conversations (return empty steps):
- "What is a SAFE note?" → empty steps
- "Hi, how are you?" → empty steps
- "Can you help me draft an intro email?" → empty steps
- "Tell me about cap tables" → empty steps

Actions (return steps with tools):
- "Schedule a meeting with Sarah at 3pm" → scheduling-agent, intent_hint: "schedule_meeting"
- "What's on my calendar tomorrow?" → calendar-summary, intent_hint: "calendar_query"
- "Create a task called Review deck" → workload-manage, intent_hint: "create_task"
- "Cancel my 3pm meeting" → calendar-manage, intent_hint: "cancel_event"
- "Message Sarah about the proposal" → send-internal-message, intent_hint: "send_message"
- "Email John about the update" → send-external-message, intent_hint: "send_email"
- "Check with Sarah first, then schedule if she agrees" → send-internal-message + wait-for-response + scheduling-agent

Rules:
1. Only use tools from the list above or the virtual "wait-for-response" tool.
2. If conversational, return { summary: "Conversational — no tools needed", requires_approval: false, steps: [] }.
3. For multi-step plans, specify dependencies between steps using depends_on.
4. Set requires_approval=true if: multiple steps, external messages, or approval_required=true on the tool.
5. Provide a clear, concise summary.
6. When in doubt whether something is an action or conversation, lean toward conversation.
7. Each tool is a self-contained agent — it will extract its own inputs from the raw message. You just need to route correctly and provide a helpful intent_hint.`;

    const recentMessages = (messages || []).slice(-5);
    const lastUserMessage = getLastUserMessage(messages);

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          ...recentMessages,
        ],
        tools: [{
          type: 'function',
          function: {
            name: 'create_workflow_plan',
            description: 'Create a structured workflow plan to accomplish the user\'s request',
            parameters: {
              type: 'object',
              properties: {
                summary: {
                  type: 'string',
                  description: 'Plain-language summary of what the plan will do',
                },
                requires_approval: {
                  type: 'boolean',
                  description: 'Whether this plan needs user approval before execution',
                },
                steps: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      step_number: { type: 'number' },
                      tool_name: { type: 'string', description: 'Name of the tool to use' },
                      description: { type: 'string', description: 'What this step does (for UI display)' },
                      intent_hint: { type: 'string', description: 'Short phrase describing the intent, e.g. "schedule_meeting", "create_task", "send_email", "cancel_event"' },
                      depends_on: {
                        type: 'array',
                        items: { type: 'number' },
                        description: 'Step numbers this depends on',
                      },
                      output_key: { type: 'string', description: 'Key to store output as' },
                    },
                    required: ['step_number', 'tool_name', 'description', 'intent_hint', 'depends_on', 'output_key'],
                    additionalProperties: false,
                  },
                },
              },
              required: ['summary', 'requires_approval', 'steps'],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: 'function', function: { name: 'create_workflow_plan' } },
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error('Planner AI error:', aiResponse.status, errText);
      const errorPlan = { summary: 'Could not plan workflow', requires_approval: false, steps: [] };
      await logPlannerRequest(supabaseAdmin, {
        company_id: company_id!,
        user_id: userId,
        trigger_source: trigger_source || 'chat',
        input_messages: messages,
        matched_gates: null,
        extra_context: extraContext,
        plan_output: null,
        plan_summary: errorPlan.summary,
        step_count: 0,
        duration_ms: Date.now() - startTime,
        error: `AI returned ${aiResponse.status}: ${errText.substring(0, 500)}`,
      });
      return new Response(JSON.stringify(errorPlan), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];

    if (!toolCall?.function?.arguments) {
      const errorPlan = { summary: 'Could not plan workflow', requires_approval: false, steps: [] };
      await logPlannerRequest(supabaseAdmin, {
        company_id: company_id!,
        user_id: userId,
        trigger_source: trigger_source || 'chat',
        input_messages: messages,
        matched_gates: null,
        extra_context: extraContext,
        plan_output: aiData,
        plan_summary: errorPlan.summary,
        step_count: 0,
        duration_ms: Date.now() - startTime,
        error: 'No tool call in AI response',
      });
      return new Response(JSON.stringify(errorPlan), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let plan;
    try {
      plan = JSON.parse(toolCall.function.arguments);
    } catch {
      const errorPlan = { summary: 'Could not parse workflow plan', requires_approval: false, steps: [] };
      await logPlannerRequest(supabaseAdmin, {
        company_id: company_id!,
        user_id: userId,
        trigger_source: trigger_source || 'chat',
        input_messages: messages,
        matched_gates: null,
        extra_context: extraContext,
        plan_output: { raw_arguments: toolCall.function.arguments },
        plan_summary: errorPlan.summary,
        step_count: 0,
        duration_ms: Date.now() - startTime,
        error: 'Failed to parse AI tool call arguments',
      });
      return new Response(JSON.stringify(errorPlan), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Validate tool names exist in registry (allow virtual tools)
    const validToolNames = new Set(tools.map((t: any) => t.name));
    const virtualTools = new Set(['wait-for-response']);
    plan.steps = (plan.steps || []).filter((s: any) =>
      validToolNames.has(s.tool_name) || virtualTools.has(s.tool_name)
    );

    // Force approval if any tool in the plan requires it
    if (!plan.requires_approval) {
      for (const step of plan.steps) {
        const tool = tools.find((t: any) => t.name === step.tool_name);
        if (tool?.approval_required) {
          plan.requires_approval = true;
          break;
        }
      }
    }

    // Force approval for multi-step plans
    if (plan.steps.length > 1) {
      plan.requires_approval = true;
    }

    // Enrich steps with edge_function info for the executor
    plan.steps = plan.steps.map((step: any) => {
      if (virtualTools.has(step.tool_name)) {
        return { ...step, edge_function: null, inputs: {} };
      }
      const tool = tools.find((t: any) => t.name === step.tool_name);
      return {
        ...step,
        edge_function: tool?.edge_function || null,
        inputs: {}, // Tools will self-extract from raw_message
      };
    });

    // ===== STORE raw_message + user_context ON THE WORKFLOW RUN =====
    // The executor will read these and pass them to each tool.
    // We store them here so they're available even if the run is created later.
    plan._raw_message = lastUserMessage;
    plan._user_context = userContext;
    plan._extra_context = extraContext || null;
    plan._trigger_source = trigger_source || 'chat';

    // Log the successful request
    await logPlannerRequest(supabaseAdmin, {
      company_id: company_id!,
      user_id: userId,
      trigger_source: trigger_source || 'chat',
      input_messages: messages,
      matched_gates: null,
      extra_context: extraContext,
      plan_output: plan,
      plan_summary: plan.summary,
      step_count: plan.steps.length,
      duration_ms: Date.now() - startTime,
      error: null,
    });

    return new Response(JSON.stringify(plan), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('Workflow planner error:', e);

    // Attempt to log the error
    try {
      if (company_id) {
        const supabaseAdmin = createClient(
          Deno.env.get('SUPABASE_URL')!,
          Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
        );
        await logPlannerRequest(supabaseAdmin, {
          company_id,
          user_id: userId,
          trigger_source: 'chat',
          input_messages: null,
          matched_gates: null,
          extra_context: null,
          plan_output: null,
          plan_summary: null,
          step_count: 0,
          duration_ms: Date.now() - startTime,
          error: e instanceof Error ? e.message : 'Unknown error',
        });
      }
    } catch (logErr) {
      console.error('Failed to log planner error:', logErr);
    }

    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/** Insert a row into workflow_planner_logs */
async function logPlannerRequest(supabase: any, data: {
  company_id: string;
  user_id: string | null;
  trigger_source: string;
  input_messages: any;
  matched_gates: any;
  extra_context: any;
  plan_output: any;
  plan_summary: string | null;
  step_count: number;
  duration_ms: number;
  error: string | null;
}) {
  try {
    await supabase.from('workflow_planner_logs').insert({
      company_id: data.company_id,
      user_id: data.user_id,
      trigger_source: data.trigger_source,
      input_messages: data.input_messages,
      matched_gates: data.matched_gates,
      extra_context: data.extra_context,
      plan_output: data.plan_output,
      plan_summary: data.plan_summary,
      step_count: data.step_count,
      duration_ms: data.duration_ms,
      error: data.error,
    });
  } catch (err) {
    console.error('Failed to log planner request:', err);
  }
}
