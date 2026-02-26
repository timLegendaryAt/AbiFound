import { ArrowLeft, Building2, Calendar, Clock, CheckCircle2, BookOpen, Users, FileText, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { DiligenceItemRow } from './DiligenceItemRow';
import type { DiligencePlan, DiligenceItemStatus, DiligenceItem } from '@/hooks/useDiligencePlans';

interface DiligencePlanDetailsProps {
  plan: DiligencePlan;
  onBack: () => void;
  onItemStatusChange: (itemId: string, status: DiligenceItemStatus) => void;
  onItemNotesChange: (itemId: string, notes: string) => void;
  onItemResponseSubmit?: (itemId: string, response: string, completed: boolean) => void;
  onItemAttachmentUpload?: (itemId: string, file: File) => void;
  onItemAttachmentRemove?: (itemId: string, url: string) => void;
  isUpdating?: boolean;
  uploadingItemId?: string | null;
}

const categoryConfig: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  learning: { label: 'Research & Learning', icon: BookOpen, color: 'text-blue-500' },
  meetings: { label: 'Meetings & Calls', icon: Users, color: 'text-purple-500' },
  materials: { label: 'Documents & Materials', icon: FileText, color: 'text-green-500' },
  red_flags: { label: 'Risk Items', icon: AlertTriangle, color: 'text-red-500' },
  // Legacy categories
  legal: { label: 'Legal', icon: FileText, color: 'text-purple-500' },
  financial: { label: 'Financial', icon: FileText, color: 'text-green-500' },
  technical: { label: 'Technical', icon: FileText, color: 'text-blue-500' },
  team: { label: 'Team', icon: Users, color: 'text-orange-500' },
  other: { label: 'Other', icon: FileText, color: 'text-muted-foreground' },
};

// Category display order (new format first, then legacy)
const categoryOrder = ['materials', 'meetings', 'learning', 'red_flags', 'legal', 'financial', 'technical', 'team', 'other'];

export function DiligencePlanDetails({
  plan,
  onBack,
  onItemStatusChange,
  onItemNotesChange,
  onItemResponseSubmit,
  onItemAttachmentUpload,
  onItemAttachmentRemove,
  isUpdating,
  uploadingItemId,
}: DiligencePlanDetailsProps) {
  const items = plan.diligence_items || [];
  
  // Calculate progress - use the synced progress_percentage if available, otherwise calculate locally
  const completedItems = items.filter(
    (item) => item.status === 'approved' || item.status === 'submitted'
  ).length;
  const progress = plan.progress_percentage > 0 
    ? plan.progress_percentage 
    : (items.length > 0 ? Math.round((completedItems / items.length) * 100) : 0);

  // Count required items
  const requiredItems = items.filter(item => item.required);
  const completedRequired = requiredItems.filter(
    item => item.status === 'approved' || item.status === 'submitted'
  ).length;

  // Group items by category
  const itemsByCategory = items.reduce((acc, item) => {
    const category = item.category || 'other';
    if (!acc[category]) acc[category] = [];
    acc[category].push(item);
    return acc;
  }, {} as Record<string, DiligenceItem[]>);

  // Sort categories by predefined order
  const sortedCategories = Object.keys(itemsByCategory).sort((a, b) => {
    const indexA = categoryOrder.indexOf(a);
    const indexB = categoryOrder.indexOf(b);
    return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-3 flex-1">
          <Avatar className="h-10 w-10">
            <AvatarImage src={plan.firm_logo_url || undefined} alt={plan.firm_name} />
            <AvatarFallback>
              <Building2 className="h-5 w-5 text-muted-foreground" />
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-bold">{plan.title}</h1>
            <p className="text-muted-foreground">{plan.firm_name}</p>
          </div>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Received</p>
                <p className="text-sm font-medium">
                  {format(new Date(plan.received_at), 'MMM d, yyyy')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Due Date</p>
                <p className="text-sm font-medium">
                  {plan.due_date ? format(new Date(plan.due_date), 'MMM d, yyyy') : 'No due date'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Progress</p>
                <p className="text-sm font-medium">
                  {completedItems}/{items.length} complete
                  {requiredItems.length > 0 && (
                    <span className="text-muted-foreground ml-1">
                      ({completedRequired}/{requiredItems.length} required)
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge
                variant={plan.status === 'completed' ? 'default' : 'secondary'}
                className={plan.status === 'completed' ? 'bg-green-500' : ''}
              >
                {plan.status.replace('_', ' ')}
              </Badge>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Progress</span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>

          {plan.description && (
            <>
              <Separator className="my-4" />
              <p className="text-sm text-muted-foreground">{plan.description}</p>
            </>
          )}
        </CardContent>
      </Card>

      <div className="space-y-6">
        {sortedCategories.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground">No diligence items yet.</p>
            </CardContent>
          </Card>
        ) : (
          sortedCategories.map((category) => {
            const config = categoryConfig[category] || categoryConfig.other;
            const Icon = config.icon;
            const categoryItems = itemsByCategory[category];
            const completedInCategory = categoryItems.filter(
              item => item.status === 'approved' || item.status === 'submitted'
            ).length;

            return (
              <Card key={category}>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Icon className={cn('h-5 w-5', config.color)} />
                    <span>{config.label}</span>
                    <Badge variant="outline" className="ml-auto text-xs font-normal">
                      {completedInCategory}/{categoryItems.length}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {categoryItems
                    .sort((a, b) => a.sort_order - b.sort_order)
                    .map((item) => (
                      <DiligenceItemRow
                        key={item.id}
                        item={item}
                        onStatusChange={(status) => onItemStatusChange(item.id, status)}
                        onNotesChange={(notes) => onItemNotesChange(item.id, notes)}
                        onResponseSubmit={
                          onItemResponseSubmit 
                            ? (response, completed) => onItemResponseSubmit(item.id, response, completed)
                            : undefined
                        }
                        onAttachmentUpload={
                          onItemAttachmentUpload
                            ? (file) => onItemAttachmentUpload(item.id, file)
                            : undefined
                        }
                        onAttachmentRemove={
                          onItemAttachmentRemove
                            ? (url) => onItemAttachmentRemove(item.id, url)
                            : undefined
                        }
                        isUpdating={isUpdating}
                        isUploading={uploadingItemId === item.id}
                      />
                    ))}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

// Helper to use cn
function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}
