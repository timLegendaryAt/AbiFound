import { useState } from 'react';
import { ClipboardCheck, Loader2 } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DiligencePlanCard } from '@/components/diligence/DiligencePlanCard';
import { DiligencePlanDetails } from '@/components/diligence/DiligencePlanDetails';
import {
  useDiligencePlans,
  type DiligencePlan,
  type DiligencePlanStatus,
} from '@/hooks/useDiligencePlans';

type FilterStatus = DiligencePlanStatus | 'all';

export default function SettingsDiligence() {
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [selectedPlan, setSelectedPlan] = useState<DiligencePlan | null>(null);
  const [uploadingItemId, setUploadingItemId] = useState<string | null>(null);

  const {
    plans,
    isLoading,
    updateItemStatus,
    updateItemNotes,
    submitItemResponse,
    uploadItemAttachment,
    removeItemAttachment,
  } = useDiligencePlans(filterStatus === 'all' ? undefined : filterStatus);

  const handleItemStatusChange = (itemId: string, status: Parameters<typeof updateItemStatus.mutate>[0]['status']) => {
    updateItemStatus.mutate({ itemId, status });
  };

  const handleItemNotesChange = (itemId: string, notes: string) => {
    updateItemNotes.mutate({ itemId, notes });
  };

  const handleItemResponseSubmit = (itemId: string, response: string, completed: boolean) => {
    submitItemResponse.mutate({ itemId, founderResponse: response, completed });
  };

  const handleItemAttachmentUpload = async (itemId: string, file: File) => {
    const plan = plans.find(p => p.diligence_items?.some(i => i.id === itemId));
    const item = plan?.diligence_items?.find(i => i.id === itemId);
    const currentUrls = item?.attachment_urls || [];

    setUploadingItemId(itemId);
    try {
      await uploadItemAttachment.mutateAsync({ itemId, file, currentUrls });
    } finally {
      setUploadingItemId(null);
    }
  };

  const handleItemAttachmentRemove = (itemId: string, url: string) => {
    const plan = plans.find(p => p.diligence_items?.some(i => i.id === itemId));
    const item = plan?.diligence_items?.find(i => i.id === itemId);
    const currentUrls = item?.attachment_urls || [];

    removeItemAttachment.mutate({ itemId, urlToRemove: url, currentUrls });
  };

  const currentPlan = selectedPlan
    ? plans.find((p) => p.id === selectedPlan.id) || selectedPlan
    : null;

  const isUpdating = updateItemStatus.isPending || updateItemNotes.isPending || submitItemResponse.isPending;

  return currentPlan ? (
    <DiligencePlanDetails
      plan={currentPlan}
      onBack={() => setSelectedPlan(null)}
      onItemStatusChange={handleItemStatusChange}
      onItemNotesChange={handleItemNotesChange}
      onItemResponseSubmit={handleItemResponseSubmit}
      onItemAttachmentUpload={handleItemAttachmentUpload}
      onItemAttachmentRemove={handleItemAttachmentRemove}
      isUpdating={isUpdating}
      uploadingItemId={uploadingItemId}
    />
  ) : (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Diligence</h1>
      </div>

      <Tabs value={filterStatus} onValueChange={(v) => setFilterStatus(v as FilterStatus)}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="in_progress">In Progress</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : plans.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <ClipboardCheck className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">No diligence plans yet</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Diligence plans from investors will appear here when they're sent.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {plans.map((plan) => (
            <DiligencePlanCard
              key={plan.id}
              plan={plan}
              onClick={() => setSelectedPlan(plan)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
