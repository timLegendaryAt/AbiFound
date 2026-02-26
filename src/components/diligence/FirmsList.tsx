import { ClipboardCheck, Building2, Calendar } from 'lucide-react';
import { format, isPast, isToday } from 'date-fns';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import type { DiligencePlan, DiligencePlanStatus } from '@/hooks/useDiligencePlans';

type FilterStatus = DiligencePlanStatus | 'all';

interface FirmsListProps {
  plans: DiligencePlan[];
  selectedPlanId: string | null;
  filterStatus: FilterStatus;
  onFilterChange: (status: FilterStatus) => void;
  onSelectPlan: (planId: string) => void;
  isLoading?: boolean;
}

export function FirmsList({
  plans,
  selectedPlanId,
  filterStatus,
  onFilterChange,
  onSelectPlan,
  isLoading,
}: FirmsListProps) {
  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="h-14 px-4 flex items-center gap-3 border-b shrink-0">
        <ClipboardCheck className="h-5 w-5 text-primary" />
        <h2 className="font-semibold">Due Diligence</h2>
      </div>

      {/* Filter Tabs */}
      <div className="px-3 py-3 border-b shrink-0">
        <Tabs value={filterStatus} onValueChange={(v) => onFilterChange(v as FilterStatus)}>
          <TabsList className="w-full grid grid-cols-4 h-8">
            <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
            <TabsTrigger value="pending" className="text-xs">Pending</TabsTrigger>
            <TabsTrigger value="in_progress" className="text-xs">Active</TabsTrigger>
            <TabsTrigger value="completed" className="text-xs">Done</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Plans List */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin h-5 w-5 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          ) : plans.length === 0 ? (
            <div className="text-center py-8 px-4">
              <ClipboardCheck className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No diligence plans</p>
            </div>
          ) : (
            plans.map((plan) => (
              <FirmListItem
                key={plan.id}
                plan={plan}
                isSelected={selectedPlanId === plan.id}
                onClick={() => onSelectPlan(plan.id)}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

interface FirmListItemProps {
  plan: DiligencePlan;
  isSelected: boolean;
  onClick: () => void;
}

function FirmListItem({ plan, isSelected, onClick }: FirmListItemProps) {
  const items = plan.diligence_items || [];
  const totalItems = items.length;
  const completedItems = items.filter(i => i.status === 'approved' || i.status === 'submitted').length;
  const progress = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  const dueDate = plan.due_date ? new Date(plan.due_date) : null;
  const isOverdue = dueDate && isPast(dueDate) && plan.status !== 'completed';
  const isDueToday = dueDate && isToday(dueDate);

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left p-3 rounded-lg transition-colors',
        isSelected
          ? 'bg-primary/10 border border-primary/20'
          : 'hover:bg-muted/50 border border-transparent'
      )}
    >
      <div className="flex items-start gap-3">
        <Avatar className="h-9 w-9 shrink-0">
          {plan.firm_logo_url ? (
            <AvatarImage src={plan.firm_logo_url} alt={plan.firm_name || 'Firm'} />
          ) : null}
          <AvatarFallback className="bg-primary/10 text-primary text-sm">
            {plan.firm_name?.charAt(0) || <Building2 className="h-4 w-4" />}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-sm truncate">{plan.firm_name || 'Unknown Firm'}</span>
            {isOverdue && (
              <Badge variant="destructive" className="text-[10px] px-1.5 py-0 shrink-0">
                Overdue
              </Badge>
            )}
            {isDueToday && !isOverdue && (
              <Badge variant="default" className="text-[10px] px-1.5 py-0 shrink-0">
                Today
              </Badge>
            )}
          </div>
          
          <p className="text-xs text-muted-foreground truncate mt-0.5">{plan.title}</p>

          <div className="flex items-center gap-2 mt-2">
            <Progress value={progress} className="h-1.5 flex-1" />
            <span className="text-xs text-muted-foreground shrink-0">{progress}%</span>
          </div>

          {dueDate && !isOverdue && !isDueToday && (
            <div className="flex items-center gap-1 mt-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3 w-3" />
              <span>Due {format(dueDate, 'MMM d')}</span>
            </div>
          )}
        </div>
      </div>
    </button>
  );
}
