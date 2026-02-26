import { ChevronRight, Clock, CheckCircle2, AlertCircle, Building2 } from 'lucide-react';
import { format, isPast, isToday } from 'date-fns';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { DiligencePlan } from '@/hooks/useDiligencePlans';

interface DiligencePlanCardProps {
  plan: DiligencePlan;
  onClick: () => void;
}

export function DiligencePlanCard({ plan, onClick }: DiligencePlanCardProps) {
  const items = plan.diligence_items || [];
  const completedItems = items.filter(
    (item) => item.status === 'approved' || item.status === 'submitted'
  ).length;
  const progress = items.length > 0 ? Math.round((completedItems / items.length) * 100) : 0;

  const isOverdue = plan.due_date && isPast(new Date(plan.due_date)) && plan.status !== 'completed';
  const isDueToday = plan.due_date && isToday(new Date(plan.due_date));

  const statusConfig = {
    pending: { label: 'Pending', variant: 'secondary' as const, icon: Clock },
    in_progress: { label: 'In Progress', variant: 'default' as const, icon: Clock },
    completed: { label: 'Completed', variant: 'default' as const, icon: CheckCircle2 },
    expired: { label: 'Expired', variant: 'destructive' as const, icon: AlertCircle },
  };

  const status = statusConfig[plan.status];
  const StatusIcon = status.icon;

  return (
    <Card
      className={cn(
        'cursor-pointer transition-all hover:shadow-md hover:border-primary/50',
        isOverdue && 'border-destructive/50'
      )}
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          <Avatar className="h-12 w-12 shrink-0">
            <AvatarImage src={plan.firm_logo_url || undefined} alt={plan.firm_name} />
            <AvatarFallback>
              <Building2 className="h-6 w-6 text-muted-foreground" />
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold truncate">{plan.title}</h3>
                <p className="text-sm text-muted-foreground">{plan.firm_name}</p>
              </div>
              <Badge
                variant={status.variant}
                className={cn(
                  'shrink-0',
                  plan.status === 'completed' && 'bg-green-500 hover:bg-green-600'
                )}
              >
                <StatusIcon className="h-3 w-3 mr-1" />
                {status.label}
              </Badge>
            </div>

            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-medium">
                  {completedItems}/{items.length} items
                </span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>

            <div className="mt-3 flex items-center justify-between">
              {plan.due_date ? (
                <Badge
                  variant={isOverdue ? 'destructive' : isDueToday ? 'default' : 'outline'}
                  className="text-xs"
                >
                  Due: {format(new Date(plan.due_date), 'MMM d, yyyy')}
                </Badge>
              ) : (
                <span className="text-xs text-muted-foreground">No due date</span>
              )}
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
