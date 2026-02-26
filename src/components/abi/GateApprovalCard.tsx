import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Zap, Check, X, Loader2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export type GateApprovalStatus = 'pending' | 'approved' | 'rejected' | 'executing' | 'completed';

interface GateApprovalCardProps {
  gateName: string;
  description: string | null;
  agentName: string | null;
  status: GateApprovalStatus;
  streamingContent?: string;
  onApprove: () => void;
  onReject: () => void;
}

export function GateApprovalCard({
  gateName,
  description,
  agentName,
  status,
  streamingContent,
  onApprove,
  onReject,
}: GateApprovalCardProps) {
  return (
    <Card className="border-primary/20 bg-primary/5 max-w-md">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">{gateName}</span>
          {agentName && (
            <Badge variant="secondary" className="text-xs">
              {agentName}
            </Badge>
          )}
        </div>

        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}

        {status === 'pending' && (
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={onApprove} className="gap-1.5">
              <Check className="h-3.5 w-3.5" />
              Approve
            </Button>
            <Button size="sm" variant="ghost" onClick={onReject} className="gap-1.5">
              <X className="h-3.5 w-3.5" />
              Skip
            </Button>
          </div>
        )}

        {status === 'executing' && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Running {agentName || gateName}...
            </div>
            {streamingContent && (
              <div className="prose prose-sm prose-invert max-w-none text-xs border-t border-slate-700/50 pt-2 mt-2">
                <ReactMarkdown>{streamingContent}</ReactMarkdown>
              </div>
            )}
          </div>
        )}

        {status === 'approved' && (
          <Badge variant="secondary" className="text-xs bg-green-500/10 text-green-600 border-green-500/20">
            Approved
          </Badge>
        )}

        {status === 'completed' && (
          <Badge variant="secondary" className="text-xs bg-green-500/10 text-green-600 border-green-500/20">
            Completed
          </Badge>
        )}

        {status === 'rejected' && (
          <Badge variant="secondary" className="text-xs">
            Skipped
          </Badge>
        )}
      </CardContent>
    </Card>
  );
}
