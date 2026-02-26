import { Building2, Calendar, FileText, Users, AlertTriangle, BookOpen } from 'lucide-react';
import { format, differenceInDays, isPast } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DiligencePlan, DiligenceItem, DiligenceItemStatus } from '@/hooks/useDiligencePlans';
import { DiligenceItemRow } from './DiligenceItemRow';
import { cn } from '@/lib/utils';

interface FirmDashboardProps {
  plan: DiligencePlan;
  onItemStatusChange: (itemId: string, status: DiligenceItemStatus) => void;
  onItemNotesChange: (itemId: string, notes: string) => void;
  onItemResponseSubmit?: (itemId: string, response: string, completed: boolean) => void;
  onItemAttachmentUpload?: (itemId: string, file: File) => void;
  onItemAttachmentRemove?: (itemId: string, url: string) => void;
  isUpdating?: boolean;
  uploadingItemId?: string | null;
}

const categoryConfig: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  materials: { label: 'Materials', icon: FileText, color: 'text-blue-600' },
  meetings: { label: 'Meetings', icon: Users, color: 'text-purple-600' },
  learning: { label: 'Research', icon: BookOpen, color: 'text-green-600' },
  red_flags: { label: 'Risk Items', icon: AlertTriangle, color: 'text-red-600' },
};

const categoryOrder = ['materials', 'meetings', 'learning', 'red_flags'];

export function FirmDashboard({
  plan,
  onItemStatusChange,
  onItemNotesChange,
  onItemResponseSubmit,
  onItemAttachmentUpload,
  onItemAttachmentRemove,
  isUpdating,
  uploadingItemId,
}: FirmDashboardProps) {
  const items = plan.diligence_items || [];
  const totalItems = items.length;
  const completedItems = items.filter(i => i.status === 'approved' || i.status === 'submitted').length;
  const requiredItems = items.filter(i => i.severity === 'high').length;
  const requiredCompleted = items.filter(i => i.severity === 'high' && (i.status === 'approved' || i.status === 'submitted')).length;
  const progress = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  const dueDate = plan.due_date ? new Date(plan.due_date) : null;
  const daysLeft = dueDate ? differenceInDays(dueDate, new Date()) : null;
  const isOverdue = dueDate && isPast(dueDate) && plan.status !== 'completed';

  // Group items by category
  const groupedItems = items.reduce((acc, item) => {
    const category = item.category || 'materials';
    if (!acc[category]) acc[category] = [];
    acc[category].push(item);
    return acc;
  }, {} as Record<string, DiligenceItem[]>);

  // Sort categories by predefined order
  const sortedCategories = categoryOrder.filter(cat => groupedItems[cat]?.length > 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Avatar className="h-16 w-16">
          {plan.firm_logo_url ? (
            <AvatarImage src={plan.firm_logo_url} alt={plan.firm_name || 'Firm'} />
          ) : null}
          <AvatarFallback className="bg-primary/10 text-primary text-2xl">
            {plan.firm_name?.charAt(0) || <Building2 className="h-8 w-8" />}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{plan.firm_name || 'Unknown Firm'}</h1>
          <p className="text-lg text-muted-foreground">{plan.title}</p>
          {plan.description && (
            <p className="text-sm text-muted-foreground mt-2">{plan.description}</p>
          )}
        </div>
        {dueDate && (
          <Badge 
            variant={isOverdue ? 'destructive' : daysLeft !== null && daysLeft <= 3 ? 'default' : 'outline'}
            className="text-sm gap-1"
          >
            <Calendar className="h-3.5 w-3.5" />
            {isOverdue ? 'Overdue' : `Due ${format(dueDate, 'MMM d, yyyy')}`}
          </Badge>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-3xl font-bold">{totalItems}</div>
            <div className="text-sm text-muted-foreground">Total Items</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-3xl font-bold text-primary">{completedItems}</div>
            <div className="text-sm text-muted-foreground">Completed</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className={cn("text-3xl font-bold", requiredItems - requiredCompleted > 0 ? "text-amber-600" : "text-green-600")}>
              {requiredItems - requiredCompleted}
            </div>
            <div className="text-sm text-muted-foreground">Required Left</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className={cn(
              "text-3xl font-bold",
              isOverdue ? "text-destructive" : daysLeft !== null && daysLeft <= 3 ? "text-amber-600" : ""
            )}>
              {daysLeft !== null ? (isOverdue ? 'Past' : `${daysLeft}d`) : '—'}
            </div>
            <div className="text-sm text-muted-foreground">Days Left</div>
          </CardContent>
        </Card>
      </div>

      {/* Overall Progress */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium">Overall Progress</span>
            <span className="text-lg font-semibold">{progress}%</span>
          </div>
          <Progress value={progress} className="h-3" />
        </CardContent>
      </Card>

      {/* Items by Category */}
      <div className="space-y-6">
        {sortedCategories.map((category) => {
          const config = categoryConfig[category] || categoryConfig.materials;
          const categoryItems = groupedItems[category];
          const categoryCompleted = categoryItems.filter(i => i.status === 'approved' || i.status === 'submitted').length;
          const Icon = config.icon;

          return (
            <Card key={category}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className={cn("h-5 w-5", config.color)} />
                    <span>{config.label}</span>
                  </div>
                  <Badge variant="outline">
                    {categoryCompleted}/{categoryItems.length}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {categoryItems.map((item) => (
                  <DiligenceItemRow
                    key={item.id}
                    item={item}
                    onStatusChange={(status) => onItemStatusChange(item.id, status)}
                    onNotesChange={(notes) => onItemNotesChange(item.id, notes)}
                    onResponseSubmit={onItemResponseSubmit ? (response, completed) => onItemResponseSubmit(item.id, response, completed) : undefined}
                    onAttachmentUpload={onItemAttachmentUpload ? (file) => onItemAttachmentUpload(item.id, file) : undefined}
                    onAttachmentRemove={onItemAttachmentRemove ? (url) => onItemAttachmentRemove(item.id, url) : undefined}
                    isUpdating={isUpdating}
                    isUploading={uploadingItemId === item.id}
                  />
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
