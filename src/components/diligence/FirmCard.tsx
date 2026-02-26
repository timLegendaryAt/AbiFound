import { Building2, Calendar, CheckCircle2, Clock, AlertCircle, ChevronRight } from 'lucide-react';
import { format, isPast, isToday } from 'date-fns';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DiligencePlan } from '@/hooks/useDiligencePlans';
import { cn } from '@/lib/utils';

interface FirmCardProps {
  plan: DiligencePlan;
  onClick: () => void;
}

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: React.ElementType }> = {
  pending: { label: 'Pending', variant: 'secondary', icon: Clock },
  in_progress: { label: 'In Progress', variant: 'default', icon: AlertCircle },
  completed: { label: 'Completed', variant: 'outline', icon: CheckCircle2 },
  expired: { label: 'Expired', variant: 'destructive', icon: AlertCircle },
};

export function FirmCard({ plan, onClick }: FirmCardProps) {
  const items = plan.diligence_items || [];
  const totalItems = items.length;
  const completedItems = items.filter(i => i.status === 'approved' || i.status === 'submitted').length;
  const requiredItems = items.filter(i => i.severity === 'high').length;
  const requiredCompleted = items.filter(i => i.severity === 'high' && (i.status === 'approved' || i.status === 'submitted')).length;
  const progress = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  const dueDate = plan.due_date ? new Date(plan.due_date) : null;
  const isOverdue = dueDate && isPast(dueDate) && plan.status !== 'completed';
  const isDueToday = dueDate && isToday(dueDate);

  const status = statusConfig[plan.status] || statusConfig.pending;
  const StatusIcon = status.icon;

  return (
    <Card 
      className={cn(
        "cursor-pointer transition-all hover:shadow-lg hover:border-primary/50 group",
        isOverdue && "border-destructive/50"
      )}
      onClick={onClick}
    >
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <Avatar className="h-12 w-12">
              {plan.firm_logo_url ? (
                <AvatarImage src={plan.firm_logo_url} alt={plan.firm_name || 'Firm'} />
              ) : null}
              <AvatarFallback className="bg-primary/10 text-primary text-lg">
                {plan.firm_name?.charAt(0) || <Building2 className="h-6 w-6" />}
              </AvatarFallback>
            </Avatar>
            <div>
              <h3 className="font-semibold text-lg">{plan.firm_name || 'Unknown Firm'}</h3>
              <p className="text-sm text-muted-foreground line-clamp-1">{plan.title}</p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
        </div>

        <div className="space-y-4">
          {/* Progress */}
          <div>
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-medium">{completedItems}/{totalItems} items</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-muted/50 rounded-lg p-2">
              <div className="text-xl font-semibold">{totalItems}</div>
              <div className="text-xs text-muted-foreground">Total</div>
            </div>
            <div className="bg-muted/50 rounded-lg p-2">
              <div className="text-xl font-semibold text-primary">{completedItems}</div>
              <div className="text-xs text-muted-foreground">Done</div>
            </div>
            <div className="bg-muted/50 rounded-lg p-2">
              <div className="text-xl font-semibold text-amber-600">{requiredItems - requiredCompleted}</div>
              <div className="text-xs text-muted-foreground">Required</div>
            </div>
          </div>

          {/* Footer with status and due date */}
          <div className="flex items-center justify-between pt-2 border-t">
            <Badge variant={status.variant} className="gap-1">
              <StatusIcon className="h-3 w-3" />
              {status.label}
            </Badge>

            {dueDate && (
              <Badge 
                variant={isOverdue ? 'destructive' : isDueToday ? 'default' : 'outline'}
                className="gap-1"
              >
                <Calendar className="h-3 w-3" />
                {isOverdue ? 'Overdue' : isDueToday ? 'Due Today' : format(dueDate, 'MMM d')}
              </Badge>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
