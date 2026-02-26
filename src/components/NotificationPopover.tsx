import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Clock, CheckSquare, Check, X, Pencil, Loader2, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useNotifications, Notification } from '@/hooks/useNotifications';
import { useApprovalRequests, ApprovalRequest } from '@/hooks/useApprovalRequests';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { format, formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

const TYPE_COLORS: Record<string, string> = {
  task_reminder: 'bg-amber-500',
  reminder: 'bg-amber-500',
  mention: 'bg-blue-500',
  due_date: 'bg-red-500',
  diligence: 'bg-emerald-500',
  assignment: 'bg-violet-500',
  default: 'bg-primary',
};

function getTypeDotColor(type: string | null) {
  if (!type) return TYPE_COLORS.default;
  return TYPE_COLORS[type] ?? TYPE_COLORS.default;
}

export function NotificationPopover() {
  const [open, setOpen] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const navigate = useNavigate();

  const { notifications, newNotifications } = useNotifications();
  const { pendingApprovals, pendingCount, updateStatus } = useApprovalRequests();
  const [actingId, setActingId] = useState<string | null>(null);

  const hasUnreadNotifications = notifications.some(n => n.status === 'unread');
  const reminderNotifications = newNotifications.filter(n => n.type === 'task_reminder');
  const generalNotifications = newNotifications.filter(n => n.type !== 'task_reminder');

  const handleMouseEnter = useCallback(() => {
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setOpen(true), 150);
  }, []);

  const handleMouseLeave = useCallback(() => {
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setOpen(false), 300);
  }, []);

  const handleNavigate = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <div onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative h-8 w-8 rounded-full"
            onClick={() => handleNavigate('/messages?tab=notifications')}
          >
            <Bell className="h-4 w-4 text-muted-foreground" />
            {hasUnreadNotifications && (
              <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-destructive" />
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={8}
          className="w-[400px] p-3 rounded-2xl border border-border bg-card shadow-xl"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <Tabs defaultValue="notifications" className="h-[480px] flex flex-col overflow-hidden">
            <TabsList className="w-full shrink-0">
              <TabsTrigger value="notifications" className="flex-1">
                Notifications
              </TabsTrigger>
              <TabsTrigger value="reminders" className="flex-1">
                Reminders
              </TabsTrigger>
              <TabsTrigger value="approvals" className="flex-1 gap-1">
                Approvals
                {pendingCount > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center h-4 min-w-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-medium">
                    {pendingCount}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="notifications" className="mt-2 flex-1 overflow-hidden">
              <NotificationTab
                items={generalNotifications.slice(0, 8)}
                emptyText="No notifications"
                onClickItem={() => handleNavigate('/messages?tab=notifications')}
              />
            </TabsContent>

            <TabsContent value="reminders" className="mt-2 flex-1 overflow-hidden">
              <NotificationTab
                items={reminderNotifications.slice(0, 8)}
                emptyText="No reminders"
                onClickItem={() => handleNavigate('/workload')}
              />
            </TabsContent>

            <TabsContent value="approvals" className="mt-2 flex-1 overflow-hidden">
              <div className="h-full overflow-y-auto">
                <div className="divide-y divide-border">
                  {pendingApprovals.length === 0 ? (
                    <p className="text-center text-muted-foreground text-sm py-6">No pending approvals</p>
                  ) : (
                    pendingApprovals.slice(0, 6).map((approval) => (
                      <ApprovalActionCard
                        key={approval.id}
                        approval={approval}
                        updateStatus={updateStatus}
                        actingId={actingId}
                        setActingId={setActingId}
                      />
                    ))
                  )}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function NotificationTab({
  items,
  emptyText,
  onClickItem,
}: {
  items: Notification[];
  emptyText: string;
  onClickItem: () => void;
}) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="divide-y divide-border">
        {items.length === 0 ? (
          <p className="text-center text-muted-foreground text-sm py-6">{emptyText}</p>
        ) : (
          items.map((n) => (
            <button
              key={n.id}
              className="w-full text-left px-3 py-3 hover:bg-accent transition-colors"
              onClick={onClickItem}
            >
              <div className="flex items-start gap-2">
                <span className={cn('mt-1.5 h-2 w-2 rounded-full shrink-0', getTypeDotColor(n.type))} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium truncate">{n.title}</p>
                    <span className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                      {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{n.content}</p>
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function getMeetingDetails(approval: ApprovalRequest) {
  const payload = approval.original_payload as Record<string, unknown> | null;
  if (!payload) return null;
  const slot = payload.selected_slot as Record<string, string> | undefined;
  const duration = payload.duration_minutes as number | undefined;
  if (!slot?.start_at) return null;
  try {
    const start = new Date(slot.start_at);
    return {
      date: format(start, 'EEE, MMM d'),
      time: format(start, 'h:mm a'),
      duration: duration ? `${duration} min` : null,
      label: slot.label || null,
    };
  } catch {
    return null;
  }
}

function ApprovalActionCard({
  approval,
  updateStatus,
  actingId,
  setActingId,
}: {
  approval: ApprovalRequest;
  updateStatus: ReturnType<typeof import('@/hooks/useApprovalRequests').useApprovalRequests>['updateStatus'];
  actingId: string | null;
  setActingId: (id: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [rescheduling, setRescheduling] = useState(false);
  const isBusy = actingId === approval.id;
  const isMeeting = approval.source === 'abivc_meeting' || approval.source === 'outbound_meeting';
  const meetingDetails = isMeeting ? getMeetingDetails(approval) : null;

  const handleAction = async (status: 'approved' | 'rejected') => {
    setActingId(approval.id);
    try {
      await updateStatus.mutateAsync({ id: approval.id, status });
    } finally {
      setActingId(null);
    }
  };

  const handleReschedule = async () => {
    if (!instructions.trim()) return;
    setRescheduling(true);
    setActingId(approval.id);
    try {
      await updateStatus.mutateAsync({ id: approval.id, status: 'rejected' });
      const payload = approval.original_payload as Record<string, unknown> | null;
      const relationshipId = payload?.relationship_id as string | undefined;
      if (relationshipId) {
        const { error } = await supabase.functions.invoke('scheduling-agent', {
          body: { relationship_id: relationshipId, custom_instruction: instructions.trim() },
        });
        if (error) throw error;
        toast.success('New meeting times requested');
      }
    } catch (err) {
      console.error('Reschedule failed:', err);
      toast.error('Failed to reschedule');
    } finally {
      setRescheduling(false);
      setActingId(null);
      setEditing(false);
      setInstructions('');
    }
  };

  return (
    <div className="px-3 py-3 space-y-2">
      <div className="flex items-center gap-2">
        <CheckSquare className="h-4 w-4 text-primary shrink-0" />
        <span className="text-sm font-medium truncate flex-1">{approval.title}</span>
      </div>
      {approval.description && (
        <p className="text-xs text-muted-foreground line-clamp-2 pl-6">{approval.description}</p>
      )}
      {meetingDetails && (
        <div className="flex items-center gap-1.5 pl-6 text-xs text-muted-foreground">
          <Calendar className="h-3 w-3" />
          <span>{meetingDetails.date} · {meetingDetails.time}</span>
          {meetingDetails.duration && <span>· {meetingDetails.duration}</span>}
        </div>
      )}
      <p className="text-[11px] text-muted-foreground pl-6">
        {formatDistanceToNow(new Date(approval.created_at), { addSuffix: true })}
      </p>

      {editing ? (
        <div className="space-y-2 pl-6">
          <Textarea
            placeholder="e.g. Schedule for next Tuesday morning instead"
            className="min-h-[60px] text-xs"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            autoFocus
          />
          <div className="flex gap-1.5">
            <Button
              size="sm"
              className="h-7 text-xs flex-1"
              disabled={!instructions.trim() || rescheduling}
              onClick={handleReschedule}
            >
              {rescheduling && <Loader2 className="h-3 w-3 animate-spin" />}
              Reschedule
            </Button>
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setEditing(false); setInstructions(''); }}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-1.5 pl-6">
          <Button
            size="sm"
            className="h-7 text-xs"
            disabled={isBusy}
            onClick={() => handleAction('approved')}
          >
            {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
            Approve
          </Button>
          <Button
            size="sm"
            variant="destructive"
            className="h-7 text-xs"
            disabled={isBusy}
            onClick={() => handleAction('rejected')}
          >
            <X className="h-3 w-3" /> Reject
          </Button>
          {isMeeting && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              disabled={isBusy}
              onClick={() => setEditing(true)}
            >
              <Pencil className="h-3 w-3" /> Edit
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
