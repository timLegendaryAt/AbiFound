import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { FirmsList } from '@/components/diligence/FirmsList';
import { FirmDashboard } from '@/components/diligence/FirmDashboard';
import { DiligenceOverview } from '@/components/diligence/DiligenceOverview';
import { useDiligencePlans, DiligencePlanStatus } from '@/hooks/useDiligencePlans';
import { Button } from '@/components/ui/button';

type FilterStatus = DiligencePlanStatus | 'all';

export default function Diligence() {
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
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

  const currentPlan = selectedPlanId ? plans.find(p => p.id === selectedPlanId) : null;
  const isUpdating = updateItemStatus.isPending || updateItemNotes.isPending || submitItemResponse.isPending;

  const handleItemStatusChange = (itemId: string, status: any) => {
    updateItemStatus.mutate({ itemId, status });
  };

  const handleItemNotesChange = (itemId: string, notes: string) => {
    updateItemNotes.mutate({ itemId, notes });
  };

  const handleItemResponseSubmit = (itemId: string, response: string, completed: boolean) => {
    submitItemResponse.mutate({ itemId, founderResponse: response, completed });
  };

  const handleItemAttachmentUpload = async (itemId: string, file: File) => {
    const item = plans.flatMap(p => p.diligence_items || []).find(i => i.id === itemId);
    const currentUrls = item?.attachment_urls || [];
    setUploadingItemId(itemId);
    try {
      await uploadItemAttachment.mutateAsync({ itemId, file, currentUrls });
    } finally {
      setUploadingItemId(null);
    }
  };

  const handleItemAttachmentRemove = (itemId: string, url: string) => {
    const item = plans.flatMap(p => p.diligence_items || []).find(i => i.id === itemId);
    const currentUrls = item?.attachment_urls || [];
    removeItemAttachment.mutate({ itemId, urlToRemove: url, currentUrls });
  };

  return (
    <AppLayout>
      <div className="h-[calc(100vh-128px)] flex bg-background rounded-3xl border overflow-hidden">
        {/* Left Panel - Firms List */}
        <div className={`w-80 shrink-0 border-r bg-muted/30 ${selectedPlanId ? 'max-lg:hidden' : ''}`}>
          <FirmsList
            plans={plans}
            selectedPlanId={selectedPlanId}
            filterStatus={filterStatus}
            onFilterChange={setFilterStatus}
            onSelectPlan={setSelectedPlanId}
            isLoading={isLoading}
          />
        </div>

        {/* Right Panel - Dashboard or Overview */}
        <div className={`flex-1 flex flex-col min-w-0 ${!selectedPlanId ? 'max-lg:hidden' : ''}`}>
          {selectedPlanId && currentPlan ? (
            <>
              {/* Mobile back button */}
              <div className="lg:hidden h-14 px-4 flex items-center border-b shrink-0">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setSelectedPlanId(null)}
                  className="gap-2 -ml-2"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Button>
              </div>
              <div className="flex-1 overflow-auto">
                <FirmDashboard
                  plan={currentPlan}
                  onItemStatusChange={handleItemStatusChange}
                  onItemNotesChange={handleItemNotesChange}
                  onItemResponseSubmit={handleItemResponseSubmit}
                  onItemAttachmentUpload={handleItemAttachmentUpload}
                  onItemAttachmentRemove={handleItemAttachmentRemove}
                  isUpdating={isUpdating}
                  uploadingItemId={uploadingItemId}
                />
              </div>
            </>
          ) : (
            <DiligenceOverview plans={plans} />
          )}
        </div>
      </div>
    </AppLayout>
  );
}
