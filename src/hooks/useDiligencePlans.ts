import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export type DiligencePlanStatus = 'pending' | 'in_progress' | 'completed' | 'expired';
export type DiligenceItemStatus = 'not_started' | 'in_progress' | 'submitted' | 'approved' | 'rejected';
export type ItemSeverity = 'low' | 'medium' | 'high';
export type ItemCategory = 'learning' | 'meetings' | 'materials' | 'red_flags';

export interface DiligenceItem {
  id: string;
  plan_id: string;
  title: string;
  description: string | null;
  category: string | null;
  status: DiligenceItemStatus;
  priority: number;
  due_date: string | null;
  notes: string | null;
  document_ids: string[];
  external_item_id: string | null;
  sort_order: number;
  required: boolean;
  severity: ItemSeverity;
  founder_response: string | null;
  attachment_urls: string[];
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DiligencePlan {
  id: string;
  company_id: string;
  firm_id: string;
  firm_name: string;
  firm_logo_url: string | null;
  title: string;
  description: string | null;
  status: DiligencePlanStatus;
  due_date: string | null;
  received_at: string;
  external_plan_id: string | null;
  pipeline_company_uuid: string | null;
  progress_percentage: number;
  created_at: string;
  updated_at: string;
  diligence_items?: DiligenceItem[];
}

export function useDiligencePlans(filterStatus?: DiligencePlanStatus) {
  const { user, company } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: plans = [], isLoading, error } = useQuery({
    queryKey: ['diligence-plans', company?.id, filterStatus],
    queryFn: async () => {
      if (!company?.id) return [];

      let query = supabase
        .from('diligence_plans')
        .select('*, diligence_items(*)')
        .eq('company_id', company.id)
        .order('due_date', { ascending: true, nullsFirst: false });

      if (filterStatus) {
        query = query.eq('status', filterStatus);
      }

      const { data, error } = await query;

      if (error) throw error;
      return (data || []) as DiligencePlan[];
    },
    enabled: !!company?.id,
  });

  const updatePlanStatus = useMutation({
    mutationFn: async ({ planId, status }: { planId: string; status: DiligencePlanStatus }) => {
      const { error } = await supabase
        .from('diligence_plans')
        .update({ status })
        .eq('id', planId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['diligence-plans'] });
      toast({ title: 'Plan status updated' });
    },
    onError: (error) => {
      toast({ title: 'Failed to update plan', description: error.message, variant: 'destructive' });
    },
  });

  const updateItemStatus = useMutation({
    mutationFn: async ({ itemId, status, notes }: { itemId: string; status: DiligenceItemStatus; notes?: string }) => {
      const updateData: { status: DiligenceItemStatus; notes?: string; completed_at?: string | null } = { status };
      if (notes !== undefined) {
        updateData.notes = notes;
      }
      // Set completed_at when marking as submitted or approved
      if (status === 'submitted' || status === 'approved') {
        updateData.completed_at = new Date().toISOString();
      } else {
        updateData.completed_at = null;
      }

      const { error } = await supabase
        .from('diligence_items')
        .update(updateData)
        .eq('id', itemId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['diligence-plans'] });
      toast({ title: 'Item updated' });
    },
    onError: (error) => {
      toast({ title: 'Failed to update item', description: error.message, variant: 'destructive' });
    },
  });

  const updateItemNotes = useMutation({
    mutationFn: async ({ itemId, notes }: { itemId: string; notes: string }) => {
      const { error } = await supabase
        .from('diligence_items')
        .update({ notes })
        .eq('id', itemId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['diligence-plans'] });
    },
    onError: (error) => {
      toast({ title: 'Failed to save notes', description: error.message, variant: 'destructive' });
    },
  });

  const linkDocumentToItem = useMutation({
    mutationFn: async ({ itemId, documentId, currentDocIds }: { itemId: string; documentId: string; currentDocIds: string[] }) => {
      const newDocIds = [...currentDocIds, documentId];
      const { error } = await supabase
        .from('diligence_items')
        .update({ document_ids: newDocIds })
        .eq('id', itemId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['diligence-plans'] });
      toast({ title: 'Document linked' });
    },
    onError: (error) => {
      toast({ title: 'Failed to link document', description: error.message, variant: 'destructive' });
    },
  });

  // Submit founder response and sync to AbiVC
  const submitItemResponse = useMutation({
    mutationFn: async ({ 
      itemId, 
      founderResponse, 
      completed,
      attachmentUrls,
    }: { 
      itemId: string; 
      founderResponse?: string;
      completed?: boolean;
      attachmentUrls?: string[];
    }) => {
      // Call the edge function to update and sync
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.access_token) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-dd-update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.session.access_token}`,
        },
        body: JSON.stringify({
          item_id: itemId,
          completed,
          founder_response: founderResponse,
          attachment_urls: attachmentUrls,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to submit response');
      }

      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['diligence-plans'] });
      toast({ 
        title: data.synced ? 'Response submitted & synced' : 'Response saved',
        description: data.synced ? 'Your response has been sent to the investor.' : 'Saved locally.',
      });
    },
    onError: (error) => {
      toast({ title: 'Failed to submit response', description: error.message, variant: 'destructive' });
    },
  });

  // Upload attachment for an item
  const uploadItemAttachment = useMutation({
    mutationFn: async ({ itemId, file, currentUrls }: { itemId: string; file: File; currentUrls: string[] }) => {
      // Get the current user for the file path
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Get user's company
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('user_id', user.id)
        .single();

      if (!profile?.company_id) throw new Error('No company found');

      // Upload file to storage
      const fileExt = file.name.split('.').pop();
      const filePath = `${profile.company_id}/diligence/${itemId}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('company-documents')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('company-documents')
        .getPublicUrl(filePath);

      const newUrls = [...currentUrls, urlData.publicUrl];

      // Update item with new attachment URL
      const { error: updateError } = await supabase
        .from('diligence_items')
        .update({ attachment_urls: newUrls })
        .eq('id', itemId);

      if (updateError) throw updateError;

      return { url: urlData.publicUrl, allUrls: newUrls };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['diligence-plans'] });
      toast({ title: 'Attachment uploaded' });
    },
    onError: (error) => {
      toast({ title: 'Failed to upload attachment', description: error.message, variant: 'destructive' });
    },
  });

  // Remove attachment from item
  const removeItemAttachment = useMutation({
    mutationFn: async ({ itemId, urlToRemove, currentUrls }: { itemId: string; urlToRemove: string; currentUrls: string[] }) => {
      const newUrls = currentUrls.filter(url => url !== urlToRemove);

      const { error } = await supabase
        .from('diligence_items')
        .update({ attachment_urls: newUrls })
        .eq('id', itemId);

      if (error) throw error;

      return newUrls;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['diligence-plans'] });
      toast({ title: 'Attachment removed' });
    },
    onError: (error) => {
      toast({ title: 'Failed to remove attachment', description: error.message, variant: 'destructive' });
    },
  });

  return {
    plans,
    isLoading,
    error,
    updatePlanStatus,
    updateItemStatus,
    updateItemNotes,
    linkDocumentToItem,
    submitItemResponse,
    uploadItemAttachment,
    removeItemAttachment,
  };
}
