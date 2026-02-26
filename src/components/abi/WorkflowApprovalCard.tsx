import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Zap, Check, X, Loader2, ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';

export type WorkflowPlanStep = {
  step_number: number;
  tool_name: string;
  description: string;
  inputs: Record<string, any>;
  depends_on: number[];
  output_key: string;
  edge_function?: string;
};

export type WorkflowApprovalStatus = 'awaiting_approval' | 'approved' | 'rejected' | 'executing' | 'completed' | 'failed';

interface WorkflowApprovalCardProps {
  summary: string;
  steps: WorkflowPlanStep[];
  status: WorkflowApprovalStatus;
  executionSteps?: Array<{
    step_number: number;
    status: string;
    result?: string;
    error?: string;
    started_at?: string;
    completed_at?: string;
  }>;
  onApprove: () => void;
  onReject: () => void;
}

const stepStatusBadge = (status: string) => {
  switch (status) {
    case 'completed':
      return <Badge variant="secondary" className="text-xs bg-green-500/10 text-green-600 border-green-500/20">Done</Badge>;
    case 'running':
      return <Badge variant="secondary" className="text-xs bg-blue-500/10 text-blue-500 border-blue-500/20 animate-pulse">Running</Badge>;
    case 'failed':
      return <Badge variant="destructive" className="text-xs">Failed</Badge>;
    case 'skipped':
      return <Badge variant="secondary" className="text-xs">Skipped</Badge>;
    case 'waiting_for_response':
      return <Badge variant="secondary" className="text-xs bg-yellow-500/10 text-yellow-600 border-yellow-500/20">Waiting</Badge>;
    case 'pending':
      return <Badge variant="secondary" className="text-xs">Pending</Badge>;
    default:
      return null;
  }
};

function formatElapsed(startedAt?: string, completedAt?: string): string | null {
  if (!startedAt) return null;
  const start = new Date(startedAt).getTime();
  const end = completedAt ? new Date(completedAt).getTime() : Date.now();
  const seconds = Math.round((end - start) / 1000);
  if (seconds < 1) return '<1s';
  return `${seconds}s`;
}

function truncateResult(result?: string): string | null {
  if (!result) return null;
  try {
    const parsed = JSON.parse(result);
    const str = JSON.stringify(parsed);
    return str.length > 120 ? str.substring(0, 120) + '…' : str;
  } catch {
    return result.length > 120 ? result.substring(0, 120) + '…' : result;
  }
}

export function WorkflowApprovalCard({
  summary,
  steps,
  status,
  executionSteps,
  onApprove,
  onReject,
}: WorkflowApprovalCardProps) {
  const [expanded, setExpanded] = useState(true);

  const currentRunningStep = executionSteps?.find(e => e.status === 'running');

  return (
    <Card className="border-primary/20 bg-primary/5 max-w-lg">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">Workflow Plan</span>
          <Badge variant="secondary" className="text-xs">
            {steps.length} step{steps.length !== 1 ? 's' : ''}
          </Badge>
        </div>

        <p className="text-sm text-foreground">{summary}</p>

        {/* Steps timeline */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          {expanded ? 'Hide' : 'Show'} steps
        </button>

        {expanded && (
          <div className="space-y-2 border-l-2 border-muted pl-3 ml-1">
            {steps.map((step, idx) => {
              const execStep = executionSteps?.find(e => e.step_number === step.step_number);
              const elapsed = formatElapsed(execStep?.started_at, execStep?.completed_at);
              const resultPreview = execStep?.status === 'completed' ? truncateResult(execStep.result) : null;
              return (
                <div key={idx} className="relative">
                  <div className="absolute -left-[calc(0.75rem+1px)] top-1.5 w-2 h-2 rounded-full bg-muted-foreground/30" />
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium">Step {step.step_number}</span>
                        <span className="text-xs text-muted-foreground truncate">{step.tool_name}</span>
                        {execStep && stepStatusBadge(execStep.status)}
                        {elapsed && <span className="text-xs text-muted-foreground">{elapsed}</span>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
                      {resultPreview && (
                        <p className="text-xs text-muted-foreground/70 mt-0.5 font-mono truncate">
                          → {resultPreview}
                        </p>
                      )}
                      {execStep?.error && (
                        <p className="text-xs text-destructive mt-0.5">{execStep.error}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {status === 'awaiting_approval' && (
          <div className="flex items-center gap-2 pt-1">
            <Button size="sm" onClick={onApprove} className="gap-1.5">
              <Check className="h-3.5 w-3.5" />
              Approve & Run
            </Button>
            <Button size="sm" variant="ghost" onClick={onReject} className="gap-1.5">
              <X className="h-3.5 w-3.5" />
              Cancel
            </Button>
          </div>
        )}

        {status === 'executing' && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {currentRunningStep
              ? `Running step ${currentRunningStep.step_number}: ${steps.find(s => s.step_number === currentRunningStep.step_number)?.description || '...'}`
              : 'Executing workflow...'}
          </div>
        )}

        {status === 'completed' && (
          <Badge variant="secondary" className="text-xs bg-green-500/10 text-green-600 border-green-500/20">
            Workflow Complete
          </Badge>
        )}

        {status === 'approved' && (
          <Badge variant="secondary" className="text-xs bg-green-500/10 text-green-600 border-green-500/20">
            Approved
          </Badge>
        )}

        {status === 'rejected' && (
          <Badge variant="secondary" className="text-xs">
            Cancelled
          </Badge>
        )}

        {status === 'failed' && (
          <Badge variant="destructive" className="text-xs">
            Failed
          </Badge>
        )}
      </CardContent>
    </Card>
  );
}
