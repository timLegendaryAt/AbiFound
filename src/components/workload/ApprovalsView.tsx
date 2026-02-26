import { useState } from 'react';
import { ApprovalRequest } from '@/hooks/useApprovalRequests';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Check, X, Pencil, Clock, ClipboardCheck, CalendarClock } from 'lucide-react';
import { UseMutationResult } from '@tanstack/react-query';
import { toast } from 'sonner';
import { format, formatDistanceToNow } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface ApprovalsViewProps {
  pendingApprovals: ApprovalRequest[];
  deferredApprovals: ApprovalRequest[];
  resolvedApprovals: ApprovalRequest[];
  isLoading: boolean;
  updateStatus: UseMutationResult<void, Error, {
    id: string;
    status: ApprovalRequest['status'];
    edited_payload?: Record<string, unknown> | null;
    deferred_until?: string | null;
  }>;
}

function ApprovalCard({ approval, updateStatus }: {
  approval: ApprovalRequest;
  updateStatus: ApprovalsViewProps['updateStatus'];
}) {
  const [editing, setEditing] = useState(false);
  const [editedPayload, setEditedPayload] = useState(
    JSON.stringify(approval.edited_payload ?? approval.original_payload ?? {}, null, 2)
  );
  const [deferDate, setDeferDate] = useState('');
  const isPending = approval.status === 'pending' || approval.status === 'deferred';

  const handleApprove = () => {
    const payload = editing ? JSON.parse(editedPayload) : undefined;
    updateStatus.mutate(
      { id: approval.id, status: 'approved', edited_payload: payload },
      { onSuccess: () => { toast.success('Approved'); setEditing(false); }, onError: () => toast.error('Failed to approve') }
    );
  };

  const handleReject = () => {
    updateStatus.mutate(
      { id: approval.id, status: 'rejected' },
      { onSuccess: () => toast.success('Rejected'), onError: () => toast.error('Failed to reject') }
    );
  };

  const handleDefer = () => {
    if (!deferDate) return;
    updateStatus.mutate(
      { id: approval.id, status: 'deferred', deferred_until: new Date(deferDate).toISOString() },
      { onSuccess: () => { toast.success('Deferred'); setDeferDate(''); }, onError: () => toast.error('Failed to defer') }
    );
  };

  const statusColor: Record<string, string> = {
    pending: 'bg-yellow-500/10 text-yellow-700 border-yellow-300',
    approved: 'bg-green-500/10 text-green-700 border-green-300',
    rejected: 'bg-destructive/10 text-destructive border-destructive/30',
    deferred: 'bg-blue-500/10 text-blue-700 border-blue-300',
  };

  return (
    <Card className="mb-3">
      <CardHeader className="py-3 px-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-sm font-medium truncate">{approval.title}</CardTitle>
            {approval.description && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{approval.description}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="outline" className={statusColor[approval.status] ?? ''}>
              {approval.status}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(approval.created_at), { addSuffix: true })}
            </span>
          </div>
        </div>
        {approval.source === 'abivc_meeting' && approval.original_payload && (() => {
          const p = approval.original_payload as Record<string, unknown>;
          const slot = p.selected_slot as { start_at?: string; end_at?: string; label?: string } | undefined;
          const dur = (p.duration_minutes as number) || 30;
          return (
            <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
              {slot?.start_at && (
                <p className="font-medium text-foreground">
                  {format(new Date(slot.start_at), 'EEE MMM d, yyyy · h:mm a')} — {dur} min
                </p>
              )}
              {slot?.label && !slot?.start_at && <p>{slot.label} — {dur} min</p>}
            </div>
          );
        })()}
        {approval.source !== 'abivc_meeting' && approval.source && (
          <span className="text-xs text-muted-foreground">Source: {approval.source}</span>
        )}
        {approval.status === 'deferred' && approval.deferred_until && (
          <span className="text-xs text-blue-600 flex items-center gap-1 mt-1">
            <CalendarClock className="h-3 w-3" />
            Deferred until {new Date(approval.deferred_until).toLocaleDateString()}
          </span>
        )}
      </CardHeader>

      {isPending && (
        <CardContent className="px-4 pb-3 pt-0 space-y-2">
          {editing && (
            <Textarea
              value={editedPayload}
              onChange={(e) => setEditedPayload(e.target.value)}
              className="font-mono text-xs min-h-[100px]"
            />
          )}
          <div className="flex items-center gap-2 flex-wrap">
            <Button size="sm" variant="outline" className="text-green-700 border-green-300 hover:bg-green-50" onClick={handleApprove}>
              <Check className="h-3.5 w-3.5 mr-1" /> Approve
            </Button>
            <Button size="sm" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/5" onClick={handleReject}>
              <X className="h-3.5 w-3.5 mr-1" /> Reject
            </Button>
            {approval.original_payload && (
              <Button size="sm" variant="outline" onClick={() => setEditing(!editing)}>
                <Pencil className="h-3.5 w-3.5 mr-1" /> {editing ? 'Cancel Edit' : 'Edit'}
              </Button>
            )}
            <Popover>
              <PopoverTrigger asChild>
                <Button size="sm" variant="outline">
                  <Clock className="h-3.5 w-3.5 mr-1" /> Defer
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-3" align="start">
                <div className="flex items-center gap-2">
                  <Input type="date" value={deferDate} onChange={(e) => setDeferDate(e.target.value)} className="w-auto" />
                  <Button size="sm" onClick={handleDefer} disabled={!deferDate}>Set</Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

export function ApprovalsView({ pendingApprovals, deferredApprovals, resolvedApprovals, isLoading, updateStatus }: ApprovalsViewProps) {
  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading approvals...</div>
      </div>
    );
  }

  const hasNone = pendingApprovals.length === 0 && deferredApprovals.length === 0 && resolvedApprovals.length === 0;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <div className="p-4 border-b">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5" /> Approvals
        </h2>
        <p className="text-sm text-muted-foreground">Review and act on pending requests</p>
      </div>
      <ScrollArea className="flex-1 p-4">
        {hasNone ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <ClipboardCheck className="h-12 w-12 mb-3" />
            <p className="text-sm font-medium">No approval requests</p>
            <p className="text-xs">When Abi or other sources send requests, they'll appear here.</p>
          </div>
        ) : (
          <>
            {pendingApprovals.length > 0 && (
              <div className="mb-4">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">Pending ({pendingApprovals.length})</h3>
                {pendingApprovals.map(a => <ApprovalCard key={a.id} approval={a} updateStatus={updateStatus} />)}
              </div>
            )}
            {deferredApprovals.length > 0 && (
              <div className="mb-4">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">Deferred ({deferredApprovals.length})</h3>
                {deferredApprovals.map(a => <ApprovalCard key={a.id} approval={a} updateStatus={updateStatus} />)}
              </div>
            )}
            {resolvedApprovals.length > 0 && (
              <div className="mb-4">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">Resolved ({resolvedApprovals.length})</h3>
                {resolvedApprovals.map(a => <ApprovalCard key={a.id} approval={a} updateStatus={updateStatus} />)}
              </div>
            )}
          </>
        )}
      </ScrollArea>
    </div>
  );
}
