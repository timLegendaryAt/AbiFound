import { ClipboardCheck, Building2, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { DiligencePlan } from '@/hooks/useDiligencePlans';
import { isPast } from 'date-fns';

interface DiligenceOverviewProps {
  plans: DiligencePlan[];
}

export function DiligenceOverview({ plans }: DiligenceOverviewProps) {
  // Calculate overall stats
  const totalPlans = plans.length;
  const activePlans = plans.filter(p => p.status === 'in_progress').length;
  const completedPlans = plans.filter(p => p.status === 'completed').length;
  const overduePlans = plans.filter(p => {
    const dueDate = p.due_date ? new Date(p.due_date) : null;
    return dueDate && isPast(dueDate) && p.status !== 'completed';
  }).length;

  // Calculate total items across all plans
  const allItems = plans.flatMap(p => p.diligence_items || []);
  const totalItems = allItems.length;
  const completedItems = allItems.filter(i => i.status === 'approved' || i.status === 'submitted').length;
  const overallProgress = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  if (totalPlans === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center px-8">
          <ClipboardCheck className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-muted-foreground mb-2">No Diligence Plans</h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            When investors send you diligence requests, they'll appear here for you to track and complete.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      {/* Header */}
      <div className="h-14 px-6 flex items-center border-b shrink-0">
        <h2 className="font-semibold">Overview</h2>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="p-4 text-center">
              <Building2 className="h-6 w-6 mx-auto text-muted-foreground mb-2" />
              <div className="text-2xl font-bold">{totalPlans}</div>
              <div className="text-xs text-muted-foreground">Total Firms</div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 text-center">
              <Clock className="h-6 w-6 mx-auto text-blue-500 mb-2" />
              <div className="text-2xl font-bold text-blue-600">{activePlans}</div>
              <div className="text-xs text-muted-foreground">In Progress</div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 text-center">
              <CheckCircle2 className="h-6 w-6 mx-auto text-green-500 mb-2" />
              <div className="text-2xl font-bold text-green-600">{completedPlans}</div>
              <div className="text-xs text-muted-foreground">Completed</div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 text-center">
              <AlertTriangle className={cn("h-6 w-6 mx-auto mb-2", overduePlans > 0 ? "text-destructive" : "text-muted-foreground")} />
              <div className={cn("text-2xl font-bold", overduePlans > 0 ? "text-destructive" : "")}>{overduePlans}</div>
              <div className="text-xs text-muted-foreground">Overdue</div>
            </CardContent>
          </Card>
        </div>

        {/* Overall Progress */}
        <Card className="mb-8">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="font-medium">Overall Completion</span>
              <span className="text-lg font-semibold">{overallProgress}%</span>
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary rounded-full transition-all duration-500"
                style={{ width: `${overallProgress}%` }}
              />
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              {completedItems} of {totalItems} items completed across all firms
            </p>
          </CardContent>
        </Card>

        {/* Select Prompt */}
        <div className="text-center py-8">
          <p className="text-muted-foreground">
            Select a firm from the list to view and manage their diligence items
          </p>
        </div>
      </div>
    </div>
  );
}
