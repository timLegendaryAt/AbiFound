import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface FormSubmission {
  id: string;
  form_id: string;
  responses: Record<string, string | string[]>;
  respondent_email: string | null;
  respondent_name: string | null;
  metadata: Record<string, unknown> | null;
  submitted_at: string;
}

export function useFormSubmissions(formId: string | undefined) {
  return useQuery({
    queryKey: ['form-submissions', formId],
    queryFn: async () => {
      if (!formId) return [];
      const { data, error } = await supabase
        .from('form_submissions')
        .select('*')
        .eq('form_id', formId)
        .order('submitted_at', { ascending: false });
      if (error) throw error;
      return data as FormSubmission[];
    },
    enabled: !!formId,
  });
}

export function useCompanyFormSubmissions(companyId: string | undefined) {
  return useQuery({
    queryKey: ['company-form-submissions', companyId],
    queryFn: async () => {
      if (!companyId) return [];
      const { data, error } = await supabase
        .from('form_submissions')
        .select('*, forms(name)')
        .eq('company_id', companyId)
        .order('submitted_at', { ascending: false });
      if (error) throw error;
      return (data || []) as (FormSubmission & { forms: { name: string } | null })[];
    },
    enabled: !!companyId,
  });
}

export function useSubmitForm() {
  return useMutation({
    mutationFn: async (data: {
      form_id: string;
      responses: Record<string, string | string[]>;
      respondent_email?: string;
      respondent_name?: string;
      company_id?: string;
    }) => {
      const { error } = await supabase
        .from('form_submissions')
        .insert({
          form_id: data.form_id,
          responses: data.responses as never,
          respondent_email: data.respondent_email || null,
          respondent_name: data.respondent_name || null,
          company_id: data.company_id || null,
        } as never);
      if (error) throw error;
    },
  });
}
