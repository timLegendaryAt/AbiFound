import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export type DocumentCategory = 'legal' | 'financial' | 'cap_table' | 'pitch' | 'other';

export interface CompanyDocument {
  id: string;
  company_id: string;
  uploaded_by: string;
  name: string;
  description: string | null;
  category: DocumentCategory;
  file_path: string;
  file_size: number;
  file_type: string;
  created_at: string;
  updated_at: string;
}

export const DOCUMENT_CATEGORIES: { value: DocumentCategory; label: string }[] = [
  { value: 'legal', label: 'Legal' },
  { value: 'financial', label: 'Financial' },
  { value: 'cap_table', label: 'Cap Table' },
  { value: 'pitch', label: 'Pitch' },
  { value: 'other', label: 'Other' },
];

export function useCompanyDocuments(filterCategory?: DocumentCategory) {
  const { user, company } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: documents = [], isLoading, error } = useQuery({
    queryKey: ['company-documents', company?.id, filterCategory],
    queryFn: async () => {
      if (!company?.id) return [];

      let query = supabase
        .from('company_documents')
        .select('*')
        .eq('company_id', company.id)
        .order('created_at', { ascending: false });

      if (filterCategory) {
        query = query.eq('category', filterCategory);
      }

      const { data, error } = await query;

      if (error) throw error;
      return (data || []) as CompanyDocument[];
    },
    enabled: !!company?.id,
  });

  const uploadDocument = useMutation({
    mutationFn: async ({
      file,
      name,
      description,
      category,
      l2FieldKey,
      l2Domain,
    }: {
      file: File;
      name: string;
      description?: string;
      category: DocumentCategory;
      l2FieldKey?: string;
      l2Domain?: string;
    }) => {
      if (!company?.id || !user?.id) throw new Error('Not authenticated');

      // Upload file to storage
      const fileExt = file.name.split('.').pop();
      const fileName = `${company.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('company-documents')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      // Create document record
      const insertData = {
          company_id: company.id,
          uploaded_by: user.id,
          name,
          description: description || null,
          category,
          file_path: fileName,
          file_size: file.size,
          file_type: file.type,
          ...(l2FieldKey ? { l2_field_key: l2FieldKey } : {}),
          ...(l2Domain ? { l2_domain: l2Domain } : {}),
        };

      const { data, error } = await supabase
        .from('company_documents')
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['company-documents'] });
      toast({ title: 'Document uploaded successfully' });
      // Trigger text extraction
      if (data?.id && company?.id) {
        supabase.functions.invoke('extract-document-text', {
          body: { document_id: data.id, company_id: company.id },
        }).catch((err) => console.error('Extraction trigger failed:', err));
      }
    },
    onError: (error) => {
      toast({ title: 'Failed to upload document', description: error.message, variant: 'destructive' });
    },
  });

  const updateDocument = useMutation({
    mutationFn: async ({
      id,
      name,
      description,
      category,
    }: {
      id: string;
      name?: string;
      description?: string;
      category?: DocumentCategory;
    }) => {
      const updateData: Partial<CompanyDocument> = {};
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (category !== undefined) updateData.category = category;

      const { error } = await supabase
        .from('company_documents')
        .update(updateData)
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['company-documents'] });
      toast({ title: 'Document updated' });
    },
    onError: (error) => {
      toast({ title: 'Failed to update document', description: error.message, variant: 'destructive' });
    },
  });

  const deleteDocument = useMutation({
    mutationFn: async (doc: CompanyDocument) => {
      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from('company-documents')
        .remove([doc.file_path]);

      if (storageError) {
        console.error('Storage delete error:', storageError);
        // Continue anyway to delete the record
      }

      // Delete record
      const { error } = await supabase
        .from('company_documents')
        .delete()
        .eq('id', doc.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['company-documents'] });
      toast({ title: 'Document deleted' });
    },
    onError: (error) => {
      toast({ title: 'Failed to delete document', description: error.message, variant: 'destructive' });
    },
  });

  const getDownloadUrl = async (filePath: string): Promise<string | null> => {
    const { data, error } = await supabase.storage
      .from('company-documents')
      .createSignedUrl(filePath, 3600); // 1 hour expiry

    if (error) {
      console.error('Error getting download URL:', error);
      return null;
    }

    return data.signedUrl;
  };

  return {
    documents,
    isLoading,
    error,
    uploadDocument,
    updateDocument,
    deleteDocument,
    getDownloadUrl,
    isUploading: uploadDocument.isPending,
  };
}
