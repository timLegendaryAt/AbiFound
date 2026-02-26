import { useState, useCallback, useRef, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

export type WorkflowPlanMetadata = {
  type: 'workflow_plan';
  workflow_run_id: string;
  summary: string;
  steps: Array<{
    step_number: number;
    tool_name: string;
    description: string;
    inputs: Record<string, any>;
    depends_on: number[];
    output_key: string;
    edge_function?: string;
  }>;
  status: 'awaiting_approval' | 'approved' | 'rejected' | 'executing' | 'completed' | 'failed';
  execution_steps?: Array<{
    step_number: number;
    status: string;
    result?: string;
    error?: string;
  }>;
};

export type AbiMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  metadata?: WorkflowPlanMetadata;
};

const ABI_CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/abi-chat`;
const WORKFLOW_PLANNER_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/workflow-planner`;
const WORKFLOW_EXECUTOR_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/workflow-executor`;

/** Reusable SSE stream parser — reads an SSE body and calls onChunk for each content delta */
async function parseSSEStream(
  body: ReadableStream<Uint8Array>,
  onChunk: (text: string) => void,
  signal?: AbortSignal
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let streamDone = false;

  while (!streamDone) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let idx: number;
    while ((idx = buffer.indexOf('\n')) !== -1) {
      let line = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 1);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (line.startsWith(':') || line.trim() === '') continue;
      if (!line.startsWith('data: ')) continue;
      const json = line.slice(6).trim();
      if (json === '[DONE]') { streamDone = true; break; }
      try {
        const parsed = JSON.parse(json);
        const content = parsed.choices?.[0]?.delta?.content as string | undefined;
        if (content) onChunk(content);
      } catch {
        buffer = line + '\n' + buffer;
        break;
      }
    }
  }
}

/** Detect recoverable 400-type errors in workflow steps */
function findRecoverableFailure(steps: any[]): { stepIndex: number; error: string; description: string } | null {
  if (!steps) return null;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (step.status === 'failed' && step.error) {
      const err = step.error as string;
      if (/returned 400|Missing|required|invalid/i.test(err)) {
        return {
          stepIndex: step.step_number ?? i,
          error: err,
          description: step.action_description || step.gate_name || step.tool_name || `Step ${i + 1}`,
        };
      }
    }
  }
  return null;
}

export function useAbiChat() {
  const { user, company } = useAuth();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AbiMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingRetryRef = useRef<{ workflow_run_id: string; step_index: number } | null>(null);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  // Create a new conversation
  const createConversation = useCallback(async (title?: string) => {
    if (!user) return null;
    const { data, error } = await supabase
      .from('abi_conversations')
      .insert({ user_id: user.id, title: title || null })
      .select('id')
      .single();
    if (error) {
      console.error('Failed to create conversation:', error);
      return null;
    }
    setConversationId(data.id);
    return data.id;
  }, [user]);

  // Persist a message to the database
  const persistMessage = useCallback(async (convId: string, role: string, content: string) => {
    const { data, error } = await supabase
      .from('abi_messages')
      .insert({ conversation_id: convId, role, content })
      .select('id, created_at')
      .single();
    if (error) console.error('Failed to persist message:', error);
    return data;
  }, []);

  // Default streaming flow (no gate matched)
  const streamDefault = useCallback(async (
    history: Array<{ role: string; content: string }>,
    convId: string,
    controller: AbortController
  ) => {
    let assistantContent = '';
    const assistantId = crypto.randomUUID();

    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) throw new Error('Not authenticated');

    const resp = await fetch(ABI_CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ messages: history }),
      signal: controller.signal,
    });

    if (!resp.ok || !resp.body) {
      const errBody = await resp.json().catch(() => ({}));
      throw new Error(errBody.error || `Request failed (${resp.status})`);
    }

    setStatusMessage(null); // Clear status once streaming starts

    await parseSSEStream(resp.body, (chunk) => {
      assistantContent += chunk;
      const snapshot = assistantContent;
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last?.id === assistantId) {
          return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: snapshot } : m));
        }
        return [...prev, { id: assistantId, role: 'assistant' as const, content: snapshot, created_at: new Date().toISOString() }];
      });
    }, controller.signal);

    if (assistantContent) {
      persistMessage(convId, 'assistant', assistantContent);
    }
  }, [persistMessage]);

  // Stream clarifying questions for a failed workflow step
  const streamClarifyingQuestions = useCallback(async (
    convId: string,
    failure: { stepIndex: number; error: string; description: string },
    workflowRunId: string,
  ) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) return;

      const questionPrompt = `A workflow step failed and I need to ask the user for more information to retry it.

The step was trying to: ${failure.description}
The error was: ${failure.error}

Ask the user 1-2 specific, friendly clarifying questions to get the missing information needed to retry this step. Be concise and helpful. Don't mention technical details like "400 error" — just ask what's needed naturally.`;

      const resp = await fetch(ABI_CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messages: [{ role: 'user', content: questionPrompt }],
        }),
      });

      if (!resp.ok || !resp.body) return;

      const questionId = crypto.randomUUID();
      let questionContent = '';

      await parseSSEStream(resp.body, (chunk) => {
        questionContent += chunk;
        const snap = questionContent;
        setMessages(prev => {
          const last = prev[prev.length - 1];
          if (last?.id === questionId) {
            return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: snap } : m);
          }
          return [...prev, { id: questionId, role: 'assistant' as const, content: snap, created_at: new Date().toISOString() }];
        });
      });

      if (questionContent) {
        persistMessage(convId, 'assistant', questionContent);
      }

      // Store retry context so the next user message triggers a retry
      pendingRetryRef.current = {
        workflow_run_id: workflowRunId,
        step_index: failure.stepIndex,
      };
    } catch (err) {
      console.error('Failed to stream clarifying questions:', err);
    }
  }, [persistMessage]);

  // Retry a failed workflow step with additional context from the user
  const retryFailedStep = useCallback(async (
    convId: string,
    userAnswer: string,
    retryContext: { workflow_run_id: string; step_index: number },
  ) => {
    setStatusMessage('Retrying with your input...');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error('Not authenticated');

      const resp = await fetch(WORKFLOW_EXECUTOR_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          workflow_run_id: retryContext.workflow_run_id,
          retry_step: retryContext.step_index,
          retry_inputs: { additional_context: userAnswer },
        }),
      });

      if (!resp.ok) throw new Error(`Retry failed (${resp.status})`);
      const result = await resp.json();

      if (result.status === 'completed') {
        // Stream a success summary
        const { data: { session: s2 } } = await supabase.auth.getSession();
        const t2 = s2?.access_token;
        if (t2) {
          const sumResp = await fetch(ABI_CHAT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t2}` },
            body: JSON.stringify({
              messages: [
                { role: 'user', content: `The workflow retry succeeded. Results: ${JSON.stringify(result.steps)}. Summarize what was accomplished concisely.` },
              ],
            }),
          });
          if (sumResp.ok && sumResp.body) {
            const sumId = crypto.randomUUID();
            let sumContent = '';
            await parseSSEStream(sumResp.body, (chunk) => {
              sumContent += chunk;
              const snap = sumContent;
              setMessages(prev => {
                const last = prev[prev.length - 1];
                if (last?.id === sumId) return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: snap } : m);
                return [...prev, { id: sumId, role: 'assistant' as const, content: snap, created_at: new Date().toISOString() }];
              });
            });
            if (sumContent) persistMessage(convId, 'assistant', sumContent);
          }
        }
      } else {
        // Still failed — check if we should ask again
        const newFailure = findRecoverableFailure(result.steps);
        if (newFailure) {
          await streamClarifyingQuestions(convId, newFailure, retryContext.workflow_run_id);
        } else {
          setMessages(prev => [...prev, {
            id: crypto.randomUUID(),
            role: 'assistant' as const,
            content: `I wasn't able to complete that action. The step failed again. You can try rephrasing your request.`,
            created_at: new Date().toISOString(),
          }]);
        }
      }
    } catch (e: any) {
      console.error('Retry error:', e);
      toast({ variant: 'destructive', title: 'Retry error', description: e.message });
    } finally {
      setStatusMessage(null);
    }
  }, [persistMessage, streamClarifyingQuestions]);

  // Poll workflow_runs for live step updates
  const startPolling = useCallback((workflowRunId: string, messageId: string) => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    pollingRef.current = setInterval(async () => {
      try {
        const { data } = await supabase
          .from('workflow_runs' as any)
          .select('status, steps')
          .eq('id', workflowRunId)
          .single();
        if (!data) return;
        const run = data as any;

        // Update the WorkflowApprovalCard metadata with latest steps
        const executionSteps = (run.steps || []).map((s: any) => ({
          step_number: s.step_number,
          status: s.status,
          result: s.result,
          error: s.error,
          started_at: s.started_at,
          completed_at: s.completed_at,
        }));

        setMessages(prev =>
          prev.map(m =>
            m.id === messageId && m.metadata?.type === 'workflow_plan'
              ? { ...m, metadata: { ...m.metadata, execution_steps: executionSteps } }
              : m
          )
        );

        // Update status message with current running step
        const runningStep = (run.steps || []).find((s: any) => s.status === 'running');
        if (runningStep) {
          setStatusMessage(`Running step ${runningStep.step_number}: ${runningStep.action_description || runningStep.gate_name || '...'}`);
        }

        // Stop polling on terminal status
        if (['completed', 'failed', 'partial', 'waiting', 'timed_out'].includes(run.status)) {
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
          }
        }
      } catch (e) {
        console.error('Polling error:', e);
      }
    }, 2000);
  }, []);

  // Plan a workflow via the planner edge function
  const planWorkflow = useCallback(async (
    history: Array<{ role: string; content: string }>,
    convId: string,
  ) => {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) throw new Error('Not authenticated');

    const resp = await fetch(WORKFLOW_PLANNER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ messages: history }),
    });

    if (!resp.ok) {
      console.error('Workflow planner failed:', resp.status);
      return null;
    }

    const plan = await resp.json();
    if (!plan.steps || plan.steps.length === 0) return null;

    // Insert a workflow_runs row
    const workflowSteps = plan.steps.map((s: any) => ({
      step_number: s.step_number,
      gate_id: null,
      gate_name: s.tool_name,
      confidence: 100,
      status: 'pending',
      action_description: s.description,
      result: null,
      error: null,
      started_at: null,
      completed_at: null,
    }));

    const { data: wfRow, error: wfErr } = await supabase
      .from('workflow_runs' as any)
      .insert({
        company_id: company?.id || null,
        triggered_by: user?.id || null,
        trigger_source: 'chat',
        trigger_summary: history[history.length - 1]?.content?.substring(0, 300) || '',
        status: plan.requires_approval ? 'awaiting_approval' : 'planned',
        steps: workflowSteps,
        plan_steps: plan.steps,
        interim_message: plan.summary,
        raw_message: plan._raw_message || history[history.length - 1]?.content || '',
        user_context: plan._user_context || '',
      })
      .select('id')
      .single();

    if (wfErr) {
      console.error('Failed to insert workflow_run:', wfErr);
    }

    const workflowRunId = (wfRow as any)?.id || crypto.randomUUID();

    return { ...plan, workflow_run_id: workflowRunId };
  }, [company?.id]);

  // Handle workflow approval/rejection
  const handleWorkflowAction = useCallback(async (
    messageId: string,
    action: 'approve' | 'reject',
  ) => {
    const msg = messages.find(m => m.id === messageId);
    if (!msg?.metadata || msg.metadata.type !== 'workflow_plan') return;

    if (action === 'reject') {
      setMessages(prev =>
        prev.map(m =>
          m.id === messageId && m.metadata?.type === 'workflow_plan'
            ? { ...m, metadata: { ...m.metadata, status: 'rejected' as const } }
            : m
        )
      );
      // Update workflow_runs status
      await supabase
        .from('workflow_runs' as any)
        .update({ status: 'failed', completed_at: new Date().toISOString() })
        .eq('id', msg.metadata.workflow_run_id);
      return;
    }

    // Approve — set to executing and call the executor
    setMessages(prev =>
      prev.map(m =>
        m.id === messageId && m.metadata?.type === 'workflow_plan'
          ? { ...m, metadata: { ...m.metadata, status: 'executing' as const } }
          : m
      )
    );
    setStatusMessage('Executing workflow...');
    startPolling(msg.metadata.workflow_run_id, messageId);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error('Not authenticated');

      const resp = await fetch(WORKFLOW_EXECUTOR_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ workflow_run_id: msg.metadata.workflow_run_id }),
      });

      if (!resp.ok) {
        throw new Error(`Executor failed (${resp.status})`);
      }

      const result = await resp.json();

      // Update the card with final execution status
      setMessages(prev =>
        prev.map(m =>
          m.id === messageId && m.metadata?.type === 'workflow_plan'
            ? {
                ...m,
                metadata: {
                  ...m.metadata,
                  status: (result.status === 'completed' ? 'completed' : 'failed') as any,
                  execution_steps: result.steps,
                },
              }
            : m
        )
      );

      // Check for recoverable failures and ask clarifying questions
      if (result.status === 'failed' || result.status === 'partial') {
        const failure = findRecoverableFailure(result.steps);
        if (failure && conversationId) {
          await streamClarifyingQuestions(conversationId, failure, msg.metadata.workflow_run_id);
          return;
        }
      }

      // Add a human-readable summary via abi-chat
      if (result.status === 'completed') {
        try {
          const { data: { session: s2 } } = await supabase.auth.getSession();
          const t2 = s2?.access_token;
          if (t2) {
            const summaryResp = await fetch(ABI_CHAT_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t2}` },
              body: JSON.stringify({
                messages: [
                  ...messages.filter(m => !m.metadata).map(m => ({ role: m.role, content: m.content })),
                  {
                    role: 'user' as const,
                    content: `The workflow just completed. Here are the execution results: ${JSON.stringify(result.steps)}. Please summarize what was accomplished in a friendly, concise way.`,
                  },
                ],
              }),
            });
            if (summaryResp.ok && summaryResp.body) {
              const summaryId = crypto.randomUUID();
              let summaryContent = '';
              await parseSSEStream(summaryResp.body, (chunk) => {
                summaryContent += chunk;
                const snap = summaryContent;
                setMessages(prev => {
                  const last = prev[prev.length - 1];
                  if (last?.id === summaryId) return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: snap } : m);
                  return [...prev, { id: summaryId, role: 'assistant' as const, content: snap, created_at: new Date().toISOString() }];
                });
              });
              if (summaryContent && conversationId) persistMessage(conversationId, 'assistant', summaryContent);
            }
          }
        } catch (summaryErr) {
          console.error('Summary generation error:', summaryErr);
          // Fallback plain message
          const summaryMsg: AbiMessage = {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: `✅ Workflow completed successfully. All ${result.steps?.length || 0} steps finished.`,
            created_at: new Date().toISOString(),
          };
          setMessages(prev => [...prev, summaryMsg]);
        }
      }
    } catch (e: any) {
      console.error('Workflow execution error:', e);
      setMessages(prev =>
        prev.map(m =>
          m.id === messageId && m.metadata?.type === 'workflow_plan'
            ? { ...m, metadata: { ...m.metadata, status: 'failed' as const } }
            : m
        )
      );
      toast({ variant: 'destructive', title: 'Workflow error', description: e.message });
    } finally {
      if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
      setStatusMessage(null);
    }
  }, [messages, startPolling, conversationId, streamClarifyingQuestions]);

  // Send a message and route through action router
  const sendMessage = useCallback(async (input: string) => {
    if (!input.trim() || isLoading) return;
    setIsLoading(true);
    setStatusMessage('Thinking...');

    let convId = conversationId;
    if (!convId) {
      convId = await createConversation(input.slice(0, 80));
      if (!convId) {
        setIsLoading(false);
        setStatusMessage(null);
        toast({ variant: 'destructive', title: 'Error', description: 'Could not start conversation' });
        return;
      }
    }

    const userMsg: AbiMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMsg]);
    persistMessage(convId, 'user', input);

    const history = [...messages, userMsg].map(m => ({ role: m.role, content: m.content }));

    try {
      // Check if there's a pending retry — route to retry flow instead of planning
      if (pendingRetryRef.current) {
        const retryContext = pendingRetryRef.current;
        pendingRetryRef.current = null;
        await retryFailedStep(convId, input, retryContext);
        return;
      }

      // Unified pipeline: always plan first, fall through to chat if no action needed
      setStatusMessage('Planning...');
      const plan = await planWorkflow(history, convId);

      if (plan && plan.steps.length > 0) {
        // Show workflow approval card
        const workflowMsg: AbiMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: '',
          created_at: new Date().toISOString(),
          metadata: {
            type: 'workflow_plan',
            workflow_run_id: plan.workflow_run_id,
            summary: plan.summary,
            steps: plan.steps,
            status: plan.requires_approval ? 'awaiting_approval' : 'executing',
          },
        };
        setMessages(prev => [...prev, workflowMsg]);

        // Auto-execute immediately if no approval needed
        if (!plan.requires_approval) {
          setStatusMessage('Executing workflow...');
          startPolling(plan.workflow_run_id, workflowMsg.id);
          try {
            const { data: { session: execSession } } = await supabase.auth.getSession();
            const execToken = execSession?.access_token;
            if (!execToken) throw new Error('Not authenticated');

            const execController = new AbortController();
            const execTimeout = setTimeout(() => execController.abort(), 60000);

            const execResp = await fetch(WORKFLOW_EXECUTOR_URL, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${execToken}`,
              },
              body: JSON.stringify({ workflow_run_id: plan.workflow_run_id }),
              signal: execController.signal,
            });
            clearTimeout(execTimeout);

            if (!execResp.ok) throw new Error(`Executor failed (${execResp.status})`);
            const execResult = await execResp.json();

            const execFinalStatus = execResult.status === 'completed' ? 'completed' : 'failed';
            setMessages(prev =>
              prev.map(m =>
                m.id === workflowMsg.id && m.metadata?.type === 'workflow_plan'
                  ? { ...m, metadata: { ...m.metadata, status: execFinalStatus as any, execution_steps: execResult.steps } }
                  : m
              )
            );

            // Check for recoverable failures and ask clarifying questions
            if (execResult.status === 'failed' || execResult.status === 'partial') {
              const failure = findRecoverableFailure(execResult.steps);
              if (failure) {
                await streamClarifyingQuestions(convId, failure, plan.workflow_run_id);
                return;
              }
            }

            if (execResult.status === 'completed') {
              try {
                const { data: { session: sumSession } } = await supabase.auth.getSession();
                const sumToken = sumSession?.access_token;
                if (sumToken) {
                  const sumResp = await fetch(ABI_CHAT_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sumToken}` },
                    body: JSON.stringify({
                      messages: [
                        ...history,
                        { role: 'user', content: `The workflow just completed. Results: ${JSON.stringify(execResult.steps)}. Summarize what was accomplished concisely.` },
                      ],
                    }),
                  });
                  if (sumResp.ok && sumResp.body) {
                    const sumId = crypto.randomUUID();
                    let sumContent = '';
                    await parseSSEStream(sumResp.body, (chunk) => {
                      sumContent += chunk;
                      const snap = sumContent;
                      setMessages(prev => {
                        const last = prev[prev.length - 1];
                        if (last?.id === sumId) return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: snap } : m);
                        return [...prev, { id: sumId, role: 'assistant' as const, content: snap, created_at: new Date().toISOString() }];
                      });
                    });
                    if (sumContent) persistMessage(convId, 'assistant', sumContent);
                  }
                }
              } catch (sumErr) {
                console.error('Summary error:', sumErr);
                setMessages(prev => [...prev, {
                  id: crypto.randomUUID(), role: 'assistant' as const,
                  content: `✅ Workflow completed. All ${execResult.steps?.length || 0} steps finished.`,
                  created_at: new Date().toISOString(),
                }]);
              }
            }
          } catch (execErr: any) {
            console.error('Auto-execute error:', execErr);
            setMessages(prev =>
              prev.map(m =>
                m.id === workflowMsg.id && m.metadata?.type === 'workflow_plan'
                  ? { ...m, metadata: { ...m.metadata, status: 'failed' as any } }
                  : m
              )
            );
            toast({ variant: 'destructive', title: 'Workflow error', description: execErr.name === 'AbortError' ? 'Workflow timed out after 60s' : execErr.message });
          } finally {
            if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
            setStatusMessage(null);
          }
        }
      } else {
        // No action needed — stream conversational response
        setStatusMessage('Generating response...');
        const controller = new AbortController();
        abortRef.current = controller;
        await streamDefault(history, convId, controller);
      }
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        console.error('Stream error:', e);
        toast({ variant: 'destructive', title: 'Abi error', description: e.message || 'Something went wrong' });
      }
    } finally {
      abortRef.current = null;
      setIsLoading(false);
      setStatusMessage(null);
    }
  }, [conversationId, messages, isLoading, createConversation, persistMessage, streamDefault, planWorkflow, startPolling, retryFailedStep, streamClarifyingQuestions]);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { messages, isLoading, sendMessage, stopStreaming, conversationId, setMessages, handleWorkflowAction, statusMessage };
}
