import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

/** Call an edge function server-to-server */
/** Per-tool timeout overrides (ms) */
const TOOL_TIMEOUT_MS: Record<string, number> = {
  'scheduling-agent': 120000,
};
const DEFAULT_TIMEOUT_MS = 120000;

async function callEdgeFunction(
  supabaseUrl: string,
  serviceKey: string,
  functionName: string,
  payload: Record<string, unknown>,
  timeoutMs?: number,
): Promise<any> {
  const effectiveTimeout = timeoutMs ?? TOOL_TIMEOUT_MS[functionName] ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);

  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`${functionName} returned ${res.status}: ${errText}`);
    }
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return await res.json();
    }
    return { content: await res.text() };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

/** Handle a wait-for-response virtual step: pause the workflow */
async function handleWaitForResponse(
  supabase: any,
  run: any,
  step: any,
  stepIndex: number,
  steps: any[],
  workflowRunId: string,
): Promise<void> {
  const waitTimeoutHours = step.inputs?.wait_timeout_hours || 24;
  let waitingFor = step.inputs?.waiting_for || 'external_response';

  const recipientName = step.inputs?.recipient_name || step.inputs?.contact_name || '';
  if (recipientName && run.company_id) {
    const { data: recipientProfile } = await supabase
      .from('profiles')
      .select('email')
      .eq('company_id', run.company_id)
      .ilike('full_name', `%${recipientName}%`)
      .limit(1)
      .maybeSingle();
    if (recipientProfile?.email) {
      waitingFor = `response_from:${recipientProfile.email.toLowerCase()}`;
    } else {
      waitingFor = `response_from_name:${recipientName.toLowerCase()}`;
    }
  }

  const resumeAfter = new Date();
  resumeAfter.setHours(resumeAfter.getHours() + waitTimeoutHours);

  steps[stepIndex] = {
    ...steps[stepIndex],
    status: 'waiting_for_response',
    started_at: new Date().toISOString(),
  };

  await supabase.from('workflow_runs').update({
    status: 'waiting',
    steps,
    waiting_for: waitingFor,
    waiting_step_index: stepIndex,
    resume_after: resumeAfter.toISOString(),
    reminder_count: 0,
  }).eq('id', workflowRunId);

  console.log(`Workflow ${workflowRunId} paused at step ${stepIndex}, waiting for: ${waitingFor}`);
}

/**
 * Build the standardized payload for a tool call.
 * Each tool receives the raw message + user context so it can self-extract inputs.
 */
function buildToolPayload(
  run: any,
  planStep: any,
  resolvedInputs: Record<string, any>,
  outputs: Record<string, any>,
  agentConfig?: { model?: string; system_prompt?: string; temperature?: string },
  channelConfig?: { system_prompt_prepend?: string; context_filters?: string[]; response_format?: string; participant_source?: string } | null,
): Record<string, unknown> {
  let userContext = run.user_context || '';

  // Parse sender identity from user_context (format: "User: Full Name (email@example.com)")
  const senderMatch = userContext.match(/User:\s*(.+?)\s*\(([^)]+)\)/);

  // Apply channel-specific context filters
  if (channelConfig?.context_filters?.includes('strip_relationships')) {
    userContext = userContext.replace(/\nRelationships \(name \| email[\s\S]*?(?=\n[A-Z]|\n$|$)/, '');
  }

  return {
    // Standard context (always included)
    company_id: run.company_id,
    user_id: run.triggered_by || undefined,
    raw_message: run.raw_message || run.trigger_summary || '',
    user_context: userContext,
    sender_name: senderMatch?.[1] || undefined,
    sender_email: senderMatch?.[2] || undefined,
    intent_hint: planStep.intent_hint || '',
    trigger_source: run.trigger_source || 'chat',
    channel_config: channelConfig || null,

    // Per-tool agent configuration (from orchestrator_tools table)
    ...(agentConfig && (agentConfig.model || agentConfig.system_prompt || agentConfig.temperature)
      ? { agent_config: agentConfig }
      : {}),

    // Inter-step outputs (from previous steps)
    previous_outputs: outputs,

    // Any explicit overrides from plan inputs or retry
    ...resolvedInputs,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { workflow_run_id, resume, retry_step, retry_inputs } = body;

    if (!workflow_run_id) {
      return new Response(JSON.stringify({ error: 'workflow_run_id required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: run, error: runErr } = await supabase
      .from('workflow_runs')
      .select('*')
      .eq('id', workflow_run_id)
      .single();

    if (runErr || !run) {
      return new Response(JSON.stringify({ error: 'Workflow run not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const planSteps = run.plan_steps || run.steps || [];
    const steps = (run.steps || []).map((s: any) => ({ ...s }));

    // === RETRY STEP HANDLING ===
    if (typeof retry_step === 'number' && retry_step >= 0 && retry_step < steps.length) {
      const retryIdx = retry_step;
      const planStep = planSteps[retryIdx] || steps[retryIdx];

      if (retry_inputs && typeof retry_inputs === 'object') {
        planSteps[retryIdx] = {
          ...planStep,
          inputs: { ...(planStep.inputs || {}), ...retry_inputs },
        };
      }

      steps[retryIdx] = {
        ...steps[retryIdx],
        status: 'pending',
        error: null,
        result: null,
        started_at: null,
        completed_at: null,
      };

      await supabase.from('workflow_runs').update({
        status: 'running',
        steps,
        plan_steps: planSteps,
      }).eq('id', workflow_run_id);

      return await executeFromStep(supabase, supabaseUrl, serviceKey, run, planSteps, steps, retryIdx, workflow_run_id, false);
    }

    // Determine start index for resume scenarios
    let startIndex = 0;
    let resumeWasNegative = false;
    if (resume && run.status === 'waiting' && run.waiting_step_index !== null && run.waiting_step_index !== undefined) {
      const waitIdx = run.waiting_step_index;
      const resumeResult = body.resume_result || 'Response received';
      if (steps[waitIdx]) {
        steps[waitIdx] = {
          ...steps[waitIdx],
          status: 'completed',
          completed_at: new Date().toISOString(),
          result: resumeResult,
        };
      }
      startIndex = waitIdx + 1;

      const negativePatterns = /\b(rejected?|no|declined?|can'?t|won'?t|doesn'?t work|not available|unavailable|negative)\b/i;
      resumeWasNegative = negativePatterns.test(resumeResult);

      await supabase.from('workflow_runs').update({
        status: 'running',
        steps,
        waiting_for: null,
        waiting_step_index: null,
        resume_after: null,
      }).eq('id', workflow_run_id);
    } else {
      await supabase.from('workflow_runs').update({ status: 'running' }).eq('id', workflow_run_id);
    }

    return await executeFromStep(supabase, supabaseUrl, serviceKey, run, planSteps, steps, startIndex, workflow_run_id, resumeWasNegative);
  } catch (e) {
    console.error('Workflow executor error:', e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/** Execute workflow steps starting from a given index */
async function executeFromStep(
  supabase: any,
  supabaseUrl: string,
  serviceKey: string,
  run: any,
  planSteps: any[],
  steps: any[],
  startIndex: number,
  workflowRunId: string,
  resumeWasNegative: boolean,
): Promise<Response> {
  const outputs: Record<string, any> = {};
  let anyFailed = false;
  let anySucceeded = false;
  let paused = false;

  // Collect outputs from already-completed steps
  for (let i = 0; i < startIndex; i++) {
    const step = steps[i];
    const planStep = planSteps[i] || step;
    if (step.status === 'completed' && planStep.output_key && step.result) {
      try {
        outputs[planStep.output_key] = JSON.parse(step.result);
      } catch {
        outputs[planStep.output_key] = step.result;
      }
    }
  }

  // === GENERIC EXECUTION LOOP ===
  for (let i = startIndex; i < steps.length; i++) {
    const step = steps[i];
    const planStep = planSteps[i] || step;

    if (step.status === 'completed') {
      anySucceeded = true;
      continue;
    }

    // Check dependencies
    const dependenciesMet = (planStep.depends_on || []).every((depIdx: number) => {
      const depStep = steps.find((s: any) => s.step_number === depIdx);
      return depStep?.status === 'completed';
    });

    if (!dependenciesMet) {
      steps[i] = { ...step, status: 'failed', error: 'Dependency not met', completed_at: new Date().toISOString() };
      anyFailed = true;
      await supabase.from('workflow_runs').update({ steps }).eq('id', workflowRunId);
      continue;
    }

    // Handle virtual wait-for-response step
    if (planStep.tool_name === 'wait-for-response') {
      await handleWaitForResponse(supabase, run, planStep, i, steps, workflowRunId);
      paused = true;
      break;
    }

    // Skip remaining steps if previous wait-for-response got a negative response
    if (resumeWasNegative && (planStep.skip_on_negative !== false)) {
      console.log(`Skipping step ${i + 1} (${planStep.tool_name}) due to negative response`);
      steps[i] = {
        ...steps[i],
        status: 'skipped',
        result: 'Skipped: the prior response was negative',
        completed_at: new Date().toISOString(),
      };
      await supabase.from('workflow_runs').update({ steps }).eq('id', workflowRunId);
      continue;
    }

    // Mark step as running
    steps[i] = { ...step, status: 'running', started_at: new Date().toISOString() };
    await supabase.from('workflow_runs').update({ steps }).eq('id', workflowRunId);

    try {
      const edgeFunction = planStep.edge_function;
      if (!edgeFunction) {
        throw new Error(`No edge function configured for tool "${planStep.tool_name}"`);
      }

      // Build inputs, resolving references to previous step outputs
      const resolvedInputs = { ...(planStep.inputs || {}) };
      for (const [key, value] of Object.entries(resolvedInputs)) {
        if (typeof value === 'string' && value.startsWith('$output.')) {
          const outputKey = value.replace('$output.', '');
          resolvedInputs[key] = outputs[outputKey] || value;
        }
      }

      // Look up per-tool agent configuration and channel prompts from orchestrator_tools
      let agentConfig: { model?: string; system_prompt?: string; temperature?: string } | undefined;
      let channelConfig: { system_prompt_prepend?: string; context_filters?: string[]; response_format?: string; participant_source?: string } | null = null;
      if (run.company_id && planStep.tool_name) {
        const { data: toolRow } = await supabase
          .from('orchestrator_tools')
          .select('agent_model, agent_system_prompt, agent_temperature, channel_prompts')
          .eq('company_id', run.company_id)
          .eq('name', planStep.tool_name)
          .maybeSingle();
        if (toolRow) {
          if (toolRow.agent_model || toolRow.agent_system_prompt || toolRow.agent_temperature) {
            agentConfig = {
              model: toolRow.agent_model || undefined,
              system_prompt: toolRow.agent_system_prompt || undefined,
              temperature: toolRow.agent_temperature || undefined,
            };
          }
          // Resolve channel-specific config based on trigger_source
          const triggerSource = run.trigger_source || 'chat';
          const channelPrompts = toolRow.channel_prompts as Record<string, any> | null;
          if (channelPrompts && channelPrompts[triggerSource]) {
            const cc = channelPrompts[triggerSource];
            channelConfig = {
              system_prompt_prepend: cc.system_prompt_prepend || undefined,
              context_filters: Array.isArray(cc.context_filters) ? cc.context_filters : (typeof cc.context_filters === 'string' ? JSON.parse(cc.context_filters) : undefined),
              response_format: cc.response_format || undefined,
              participant_source: cc.participant_source || undefined,
            };
            console.log(`Channel config for ${planStep.tool_name} (${triggerSource}):`, JSON.stringify(channelConfig));
          }
        }
      }

      // Build the standardized tool payload with raw_message, user_context, intent_hint, agent_config, channel_config
      const toolPayload = buildToolPayload(run, planStep, resolvedInputs, outputs, agentConfig, channelConfig);

      // Store payload in step for debugging (truncated to avoid bloat)
      const payloadStr = JSON.stringify(toolPayload);
      steps[i] = {
        ...steps[i],
        payload: payloadStr.length > 3000 ? payloadStr.substring(0, 3000) + '...' : payloadStr,
      };
      await supabase.from('workflow_runs').update({ steps }).eq('id', workflowRunId);

      // Call edge function
      const result = await callEdgeFunction(supabaseUrl, serviceKey, edgeFunction, toolPayload);
      const completedAt = new Date().toISOString();

      // Store output
      if (planStep.output_key) {
        outputs[planStep.output_key] = result;
      }

      // Build structured step log
      const resultStr = typeof result === 'string' ? result : JSON.stringify(result);
      const resultSummary = resultStr.length > 200 ? resultStr.substring(0, 200) + '...' : resultStr;
      const stepLog = [
        { ts: steps[i].started_at, type: 'sent', summary: `Called ${edgeFunction} with ${Object.keys(resolvedInputs).length} inputs` },
        { ts: completedAt, type: 'received', summary: `Completed: ${resultSummary}` },
      ];

      steps[i] = {
        ...steps[i],
        status: 'completed',
        result: resultStr.substring(0, 2000),
        tool_name: planStep.tool_name || undefined,
        edge_function: planStep.edge_function || undefined,
        completed_at: completedAt,
        step_log: stepLog,
      };
      anySucceeded = true;
    } catch (err) {
      console.error(`Step ${i + 1} (${planStep.tool_name}) failed:`, err);
      const failedAt = new Date().toISOString();
      const errMsg = err instanceof Error ? err.message : String(err);
      steps[i] = {
        ...steps[i],
        status: 'failed',
        error: errMsg,
        tool_name: planStep.tool_name || undefined,
        edge_function: planStep.edge_function || undefined,
        completed_at: failedAt,
        step_log: [
          { ts: steps[i].started_at, type: 'sent', summary: `Called ${planStep.edge_function || planStep.tool_name} with ${Object.keys(planStep.inputs || {}).length} inputs` },
          { ts: failedAt, type: 'error', summary: `Failed: ${errMsg.substring(0, 200)}` },
        ],
      };
      anyFailed = true;
    }

    await supabase.from('workflow_runs').update({ steps }).eq('id', workflowRunId);
  }

  // If paused, return early with waiting status
  if (paused) {
    return new Response(JSON.stringify({ status: 'waiting', steps, outputs }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Determine final status
  const finalStatus = anyFailed && anySucceeded
    ? 'partial'
    : anyFailed
    ? 'failed'
    : 'completed';

  await supabase.from('workflow_runs').update({
    status: finalStatus,
    steps,
    completed_at: new Date().toISOString(),
  }).eq('id', workflowRunId);

  return new Response(JSON.stringify({ status: finalStatus, steps, outputs }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
