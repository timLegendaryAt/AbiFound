import { useState } from 'react';
import { formatDistanceToNow, differenceInSeconds, format } from 'date-fns';
import { Mail, MessageSquare, ChevronDown, ChevronRight, RefreshCw, Clock, CheckCircle2, XCircle, AlertCircle, Loader2, Circle, Code, SkipForward, Hourglass, FileText, Send, Calendar, ListTree, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useWorkflowRuns, WorkflowRun, WorkflowStep, WorkflowPlanStep } from '@/hooks/useWorkflowRuns';
import { cn } from '@/lib/utils';

// ─── Status badge ────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: WorkflowRun['status'] }) {
  const cfg: Record<string, { label: string; className: string; icon: React.ReactNode }> = {
    planned: {
      label: 'Planned',
      className: 'border-border text-muted-foreground',
      icon: <Circle className="h-3 w-3" />,
    },
    running: {
      label: 'Running',
      className: 'border-primary/50 text-primary animate-pulse',
      icon: <Loader2 className="h-3 w-3 animate-spin" />,
    },
    waiting: {
      label: 'Waiting',
      className: 'border-warning/50 text-warning',
      icon: <Clock className="h-3 w-3" />,
    },
    completed: {
      label: 'Completed',
      className: 'border-success/50 text-success',
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    partial: {
      label: 'Partial',
      className: 'border-warning/50 text-warning',
      icon: <AlertCircle className="h-3 w-3" />,
    },
    failed: {
      label: 'Failed',
      className: 'border-destructive/50 text-destructive',
      icon: <XCircle className="h-3 w-3" />,
    },
    awaiting_approval: {
      label: 'Awaiting Approval',
      className: 'border-primary/50 text-primary',
      icon: <Hourglass className="h-3 w-3" />,
    },
    timed_out: {
      label: 'Timed Out',
      className: 'border-destructive/50 text-destructive',
      icon: <Clock className="h-3 w-3" />,
    },
  };

  const c = cfg[status] ?? cfg.planned;

  return (
    <Badge
      variant="outline"
      className={cn('flex items-center gap-1 text-xs font-semibold uppercase tracking-wide', c.className)}
    >
      {c.icon}
      {c.label}
    </Badge>
  );
}

// ─── Step status icon ────────────────────────────────────────────────────────

function StepStatusIcon({ status }: { status: WorkflowStep['status'] }) {
  if (status === 'completed') return <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />;
  if (status === 'failed') return <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />;
  if (status === 'running') return <Loader2 className="h-3.5 w-3.5 text-primary animate-spin shrink-0" />;
  if (status === 'waiting_confirmation' || status === 'waiting_for_response') return <Clock className="h-3.5 w-3.5 text-warning shrink-0" />;
  if (status === 'skipped') return <SkipForward className="h-3.5 w-3.5 text-muted-foreground shrink-0" />;
  return <Circle className="h-3.5 w-3.5 text-muted-foreground shrink-0" />;
}

// ─── Resolve step display name ───────────────────────────────────────────────

function getStepDisplayName(step: WorkflowStep, planStep?: WorkflowPlanStep): string {
  if (step.tool_name) return step.tool_name;
  if (planStep?.tool_name) return planStep.tool_name;
  if (step.gate_name && step.gate_name !== 'null') return step.gate_name;
  return `Step ${step.step_number}`;
}

// ─── Parsed scheduling result ────────────────────────────────────────────────

function ParsedSchedulingResult({ resultStr }: { resultStr: string }) {
  try {
    const data = JSON.parse(resultStr);
    if (!data.proposedSlots && !data.booked) return null;

    return (
      <div className="mt-1 space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={data.booked ? 'default' : 'outline'} className="text-xs">
            <Calendar className="h-3 w-3 mr-1" />
            {data.booked ? 'Booked' : 'Proposed'}
          </Badge>
          {data.meetingTitle && (
            <span className="text-xs font-medium text-foreground">"{data.meetingTitle}"</span>
          )}
          {data.attendeeNames && (
            <span className="text-xs text-muted-foreground">
              with {data.attendeeNames.filter((_: string, i: number) => i > 0).join(', ') || 'self'}
            </span>
          )}
        </div>
        {data.proposedSlots?.map((slot: { label: string; start_at: string; title?: string }, idx: number) => (
          <div key={idx} className="rounded-md bg-muted/40 border border-border px-3 py-1.5 text-xs flex items-center gap-2">
            <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
            <span>{slot.label}</span>
            {slot.title && <span className="text-muted-foreground">— {slot.title}</span>}
          </div>
        ))}
      </div>
    );
  } catch {
    return null;
  }
}

// ─── Summarize helpers ───────────────────────────────────────────────────────

function summarizePayload(payload: string, toolName?: string): string | null {
  try {
    const data = JSON.parse(payload);
    if (toolName === 'schedule-meeting' || data.intent_hint?.includes('schedul')) {
      const parts: string[] = [];
      if (data.title) parts.push(`title="${data.title}"`);
      if (data.intent_hint) parts.push(`intent=${data.intent_hint}`);
      if (data.date_hint) parts.push(`date="${data.date_hint}"`);
      const participants = data.participants || data.inputParticipants;
      if (participants) parts.push(`participants=${JSON.stringify(participants)}`);
      if (data.unresolvedExternalEmails?.length) parts.push(`external=${JSON.stringify(data.unresolvedExternalEmails)}`);
      if (data.raw_message) {
        const msg = data.raw_message.length > 80 ? data.raw_message.substring(0, 80) + '...' : data.raw_message;
        parts.push(`msg="${msg}"`);
      }
      return parts.join(', ');
    }
    if (toolName === 'send-external-message' || toolName === 'send-dd-update') {
      const parts: string[] = [];
      if (data.recipient_email || data.to) parts.push(`to=${data.recipient_email || data.to}`);
      if (data.subject) parts.push(`subject="${data.subject}"`);
      return parts.join(', ') || null;
    }
    // Generic: show first 3 meaningful keys
    const skip = new Set(['company_id', 'user_id', 'previous_outputs', 'agent_config', 'user_context']);
    const entries = Object.entries(data).filter(([k]) => !skip.has(k));
    return entries.slice(0, 4).map(([k, v]) => {
      const val = typeof v === 'string' ? (v.length > 60 ? `"${v.substring(0, 60)}..."` : `"${v}"`) : JSON.stringify(v);
      return `${k}=${val}`;
    }).join(', ');
  } catch {
    return null;
  }
}

function summarizeResult(result: string, toolName?: string): string | null {
  try {
    const data = JSON.parse(result);
    if (toolName === 'schedule-meeting' || data.proposedSlots || data.booked !== undefined) {
      return null; // Use ParsedSchedulingResult instead
    }
    if (data.content) return data.content.substring(0, 150);
    if (data.message) return data.message.substring(0, 150);
    if (data.error) return `Error: ${data.error}`;
    return result.substring(0, 150);
  } catch {
    return result.length > 150 ? result.substring(0, 150) + '...' : result;
  }
}

// ─── Single workflow row ─────────────────────────────────────────────────────

function WorkflowRow({ run }: { run: WorkflowRun }) {
  const [open, setOpen] = useState(false);
  const [expandedInputs, setExpandedInputs] = useState<Set<number>>(new Set());
  const [expandedPayloads, setExpandedPayloads] = useState<Set<number>>(new Set());
  const [showContext, setShowContext] = useState(false);
  const [showPlan, setShowPlan] = useState(false);

  const elapsed =
    run.completed_at && run.created_at
      ? differenceInSeconds(new Date(run.completed_at), new Date(run.created_at))
      : null;

  const SourceIcon = run.trigger_source === 'email' ? Mail : MessageSquare;
  const planSteps = run.plan_steps || [];
  const planCount = planSteps.length;
  const execCount = run.steps.filter(s => s.status === 'completed').length;

  const toggleInputs = (stepNum: number) => {
    setExpandedInputs(prev => {
      const next = new Set(prev);
      if (next.has(stepNum)) next.delete(stepNum);
      else next.add(stepNum);
      return next;
    });
  };

  const togglePayload = (stepNum: number) => {
    setExpandedPayloads(prev => {
      const next = new Set(prev);
      if (next.has(stepNum)) next.delete(stepNum);
      else next.add(stepNum);
      return next;
    });
  };

  // Check if run has raw_message or user_context
  const hasContext = !!(run.raw_message || run.user_context);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button className="w-full text-left px-4 py-3 hover:bg-muted/40 transition-colors border-b border-border last:border-0 group">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-muted-foreground group-hover:text-foreground transition-colors">
              {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </span>

            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <StatusBadge status={run.status} />
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <SourceIcon className="h-3 w-3" />
                  {run.trigger_source.charAt(0).toUpperCase() + run.trigger_source.slice(1)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(run.created_at), { addSuffix: true })}
                </span>
                {elapsed !== null && (
                  <span className="text-xs text-muted-foreground font-medium">· {elapsed}s total</span>
                )}
                {planCount > 0 && (
                  <span className="text-xs text-muted-foreground">
                    · {execCount}/{planCount} steps
                  </span>
                )}
              </div>

              {run.trigger_summary && (
                <p className="text-sm text-foreground truncate max-w-2xl">
                  "{run.trigger_summary}"
                </p>
              )}

              {/* Step pills (collapsed preview) */}
              {!open && run.steps.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {run.steps.map((step, idx) => {
                    const ps = planSteps[idx];
                    return (
                      <span
                        key={step.step_number}
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground"
                      >
                        <StepStatusIcon status={step.status} />
                        {getStepDisplayName(step, ps)}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </button>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className="px-4 pb-4 pt-1 ml-7 space-y-3 border-b border-border last:border-0">
          {/* Timeline info */}
          <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
            <span>Started: {format(new Date(run.created_at), 'MMM d, h:mm:ss a')}</span>
            {run.completed_at && (
              <span>Ended: {format(new Date(run.completed_at), 'MMM d, h:mm:ss a')}</span>
            )}
            {elapsed !== null && (
              <span className="font-medium text-foreground">Duration: {elapsed}s</span>
            )}
          </div>

          {/* Raw message / user context (collapsible) */}
          {hasContext && (
            <Collapsible open={showContext} onOpenChange={setShowContext}>
              <CollapsibleTrigger asChild>
                <button className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                  <FileText className="h-3 w-3" />
                  {showContext ? 'Hide' : 'Show'} context
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="mt-1 space-y-2">
                  {run.raw_message && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-0.5">Raw Message:</p>
                      <pre className="rounded-md bg-muted/60 px-3 py-2 text-xs font-mono overflow-x-auto max-h-40 whitespace-pre-wrap">
                        {run.raw_message}
                      </pre>
                    </div>
                  )}
                  {run.user_context && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-0.5">User Context:</p>
                      <pre className="rounded-md bg-muted/60 px-3 py-2 text-xs font-mono overflow-x-auto max-h-40 whitespace-pre-wrap">
                        {run.user_context}
                      </pre>
                    </div>
                  )}
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}

          {/* Waiting info */}
          {run.status === 'waiting' && run.waiting_for && (
            <div className="rounded-md bg-warning/10 border border-warning/20 px-3 py-2 text-xs space-y-0.5">
              <p className="font-medium text-warning">Waiting for: <span className="font-normal text-foreground">{run.waiting_for}</span></p>
              {run.resume_after && (
                <p className="text-muted-foreground">Times out: {format(new Date(run.resume_after), 'MMM d, h:mm a')}</p>
              )}
            </div>
          )}

          {/* Interim message */}
          {run.interim_message && (
            <div className="rounded-md bg-muted/60 px-3 py-2 text-sm text-muted-foreground italic">
              Abi said: "{run.interim_message}"
            </div>
          )}

          {/* Planner decisions (collapsible) */}
          {planSteps.length > 0 && (
            <Collapsible open={showPlan} onOpenChange={setShowPlan}>
              <CollapsibleTrigger asChild>
                <button className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                  <ListTree className="h-3 w-3" />
                  {showPlan ? 'Hide' : 'Show'} plan ({planSteps.length} steps)
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="mt-1 rounded-md border border-border bg-muted/30 divide-y divide-border">
                  {planSteps.map((ps, idx) => (
                    <div key={idx} className="px-3 py-2 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-medium">Step {ps.step_number}:</span>
                        <Badge variant="outline" className="text-xs font-mono">{ps.tool_name}</Badge>
                        {ps.edge_function && (
                          <span className="text-xs text-muted-foreground">→ {ps.edge_function}</span>
                        )}
                        {ps.output_key && (
                          <span className="text-xs text-muted-foreground italic">out: {ps.output_key}</span>
                        )}
                      </div>
                      {ps.description && (
                        <p className="text-xs text-muted-foreground">{ps.description}</p>
                      )}
                      {ps.intent_hint && (
                        <p className="text-xs text-muted-foreground/70 italic">hint: {ps.intent_hint}</p>
                      )}
                      {ps.depends_on && ps.depends_on.length > 0 && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <ArrowRight className="h-3 w-3" />
                          depends on: {ps.depends_on.join(', ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}

          {/* Steps timeline */}
          {run.steps.length > 0 && (
            <div className="space-y-1">
              {run.steps.map((step, idx) => {
                const planStep = planSteps[idx];
                const stepElapsed =
                  step.started_at && step.completed_at
                    ? differenceInSeconds(new Date(step.completed_at), new Date(step.started_at))
                    : null;
                const edgeFn = step.edge_function || planStep?.edge_function;
                const isSchedulingStep = edgeFn === 'scheduling-agent' || step.tool_name === 'schedule-meeting';
                const showPayload = expandedPayloads.has(step.step_number);
                const showResult = expandedInputs.has(step.step_number);

                // Inline summaries
                const payloadSummary = step.payload ? summarizePayload(step.payload, step.tool_name || planStep?.tool_name) : null;
                const resultSummary = step.result ? summarizeResult(step.result, step.tool_name || planStep?.tool_name) : null;

                return (
                  <div key={step.step_number} className="flex gap-3">
                    <div className="flex flex-col items-center pt-0.5">
                      <StepStatusIcon status={step.status} />
                      {idx < run.steps.length - 1 && (
                        <div className="w-px flex-1 bg-border mt-1" />
                      )}
                    </div>

                    <div className="pb-3 min-w-0 flex-1">
                      {/* Step header */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium">
                          Step {step.step_number}: {getStepDisplayName(step, planStep)}
                        </span>
                        {edgeFn && (
                          <>
                            <ArrowRight className="h-3 w-3 text-muted-foreground" />
                            <Badge variant="outline" className="text-xs font-mono">{edgeFn}</Badge>
                          </>
                        )}
                        {stepElapsed !== null && (
                          <span className="text-xs text-muted-foreground">({stepElapsed}s)</span>
                        )}
                        <span
                          className={cn('text-xs font-medium', {
                            'text-success': step.status === 'completed',
                            'text-destructive': step.status === 'failed',
                            'text-warning': step.status === 'waiting_confirmation' || step.status === 'waiting_for_response',
                            'text-primary': step.status === 'running',
                            'text-muted-foreground': step.status === 'pending' || step.status === 'skipped',
                          })}
                        >
                          {step.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      {/* Inline sent summary */}
                      {payloadSummary && (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          <span className="font-medium text-foreground/70">Sent:</span> {payloadSummary}
                        </p>
                      )}

                      {/* Inline result summary or parsed scheduling result */}
                      {step.result && (
                        <div className="mt-0.5">
                          {isSchedulingStep ? (
                            <ParsedSchedulingResult resultStr={step.result} />
                          ) : resultSummary ? (
                            <p className="text-xs text-muted-foreground">
                              <span className="font-medium text-foreground/70">Result:</span> {resultSummary}
                            </p>
                          ) : null}
                        </div>
                      )}

                      {/* Error inline */}
                      {step.error && (
                        <p className="text-xs text-destructive mt-0.5">
                          <span className="font-medium">Error:</span> {step.error}
                        </p>
                      )}

                      {/* Step log entries */}
                      {step.step_log && step.step_log.length > 0 && (
                        <div className="mt-1 space-y-0.5">
                          {step.step_log.map((log, logIdx) => (
                            <p key={logIdx} className={cn('text-xs', {
                              'text-muted-foreground': log.type === 'sent' || log.type === 'received',
                              'text-destructive': log.type === 'error',
                            })}>
                              {log.ts && <span className="text-muted-foreground/60 mr-1">{format(new Date(log.ts), 'h:mm:ss a')}</span>}
                              {log.summary}
                            </p>
                          ))}
                        </div>
                      )}

                      {/* Expandable raw data toggles */}
                      <div className="flex items-center gap-3 mt-1">
                        {step.payload && (
                          <button
                            onClick={() => togglePayload(step.step_number)}
                            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                          >
                            <Code className="h-3 w-3" />
                            {showPayload ? 'Hide' : 'Show'} raw payload
                          </button>
                        )}
                        {step.result && (
                          <button
                            onClick={() => toggleInputs(step.step_number)}
                            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                          >
                            <FileText className="h-3 w-3" />
                            {showResult ? 'Hide' : 'Show'} raw result
                          </button>
                        )}
                      </div>

                      {showPayload && step.payload && (
                        <pre className="mt-1 rounded-md bg-primary/5 border border-primary/10 px-3 py-2 text-xs font-mono overflow-x-auto max-h-48 whitespace-pre-wrap">
                          {(() => {
                            try {
                              return JSON.stringify(JSON.parse(step.payload), null, 2);
                            } catch {
                              return step.payload;
                            }
                          })()}
                        </pre>
                      )}

                      {showResult && step.result && (
                        <pre className="mt-1 rounded-md bg-muted/60 px-3 py-2 text-xs font-mono overflow-x-auto max-h-48 whitespace-pre-wrap">
                          {(() => {
                            try {
                              return JSON.stringify(JSON.parse(step.result), null, 2);
                            } catch {
                              return step.result;
                            }
                          })()}
                        </pre>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {run.steps.length === 0 && (
            <p className="text-xs text-muted-foreground">No steps recorded.</p>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

// ─── Main tab ────────────────────────────────────────────────────────────────

export function WorkflowRunsTab() {
  const [sourceFilter, setSourceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const { data: runs, isLoading, refetch, isFetching } = useWorkflowRuns({
    source: sourceFilter,
    status: statusFilter,
  });

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="w-[160px] h-8 text-sm">
            <SelectValue placeholder="All Sources" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            <SelectItem value="email">Email</SelectItem>
            <SelectItem value="chat">Chat</SelectItem>
            <SelectItem value="api">API</SelectItem>
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px] h-8 text-sm">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="awaiting_approval">Awaiting Approval</SelectItem>
            <SelectItem value="waiting">Waiting</SelectItem>
            <SelectItem value="running">Running</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="partial">Partial</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
            <SelectItem value="timed_out">Timed Out</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          size="sm"
          className="h-8 ml-auto"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          {isFetching ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          <span className="ml-1.5">Refresh</span>
        </Button>
      </div>

      {/* Live feed */}
      <div className="rounded-lg border border-border overflow-hidden">
        {isLoading && (
          <div className="space-y-0 divide-y divide-border">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="px-4 py-3 space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-4 w-12" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-4 w-3/4" />
              </div>
            ))}
          </div>
        )}

        {!isLoading && (!runs || runs.length === 0) && (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
              <Clock className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">No workflow runs yet</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs">
              Workflows will appear here when Abi processes emails or chat requests through the orchestrator pipeline.
            </p>
          </div>
        )}

        {!isLoading && runs && runs.length > 0 && (
          <ScrollArea className="max-h-[600px]">
            <div>
              {runs.map((run) => (
                <WorkflowRow key={run.id} run={run} />
              ))}
            </div>
          </ScrollArea>
        )}
      </div>

      {runs && runs.length > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          {runs.length} run{runs.length !== 1 ? 's' : ''} · Updates live via realtime
        </p>
      )}
    </div>
  );
}
