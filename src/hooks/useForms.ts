import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

// Types for forms (since they're not in the generated types yet)
export type FormStatus = 'draft' | 'published' | 'archived';
export type FormElementType = 
  | 'screen' | 'hang_screen' | 'exit_screen'
  | 'short_text' | 'long_text' | 'number'
  | 'first_name' | 'last_name' | 'email'
  | 'business_name' | 'website' | 'linkedin_profile'
  | 'multiple_choice' | 'checkbox' | 'dropdown'
  | 'logo_upload';

export interface Form {
  id: string;
  name: string;
  description: string | null;
  status: FormStatus;
  settings: Record<string, unknown> | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface FormElement {
  id: string;
  form_id: string;
  type: FormElementType;
  title: string;
  description: string | null;
  required: boolean;
  settings: Record<string, unknown> | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface FormWithElements extends Form {
  form_elements: FormElement[];
}

// Fetch all forms
export function useForms() {
  return useQuery({
    queryKey: ['forms'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('forms')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as Form[];
    },
  });
}

// Fetch single form with elements
export function useForm(formId: string | undefined) {
  return useQuery({
    queryKey: ['forms', formId],
    queryFn: async () => {
      if (!formId) return null;
      
      const { data, error } = await supabase
        .from('forms')
        .select(`
          *,
          form_elements (*)
        `)
        .eq('id', formId)
        .single();
      
      if (error) throw error;
      
      // Sort elements by sort_order
      const form = data as FormWithElements;
      form.form_elements = form.form_elements?.sort((a, b) => a.sort_order - b.sort_order) || [];
      
      return form;
    },
    enabled: !!formId,
  });
}

// Create form
export function useCreateForm() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  
  return useMutation({
    mutationFn: async (data: { name: string; description?: string }) => {
      if (!user) throw new Error('User not authenticated');
      
      const { data: form, error } = await supabase
        .from('forms')
        .insert({
          name: data.name,
          description: data.description || null,
          created_by: user.id,
          status: 'draft',
        })
        .select()
        .single();
      
      if (error) throw error;
      return form as Form;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forms'] });
    },
  });
}

// Update form
export function useUpdateForm() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string; name?: string; description?: string; status?: FormStatus; settings?: Record<string, unknown> }) => {
      const updateData: Record<string, unknown> = {};
      if (data.name !== undefined) updateData.name = data.name;
      if (data.description !== undefined) updateData.description = data.description;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.settings !== undefined) updateData.settings = data.settings;

      const { data: form, error } = await supabase
        .from('forms')
        .update(updateData as never)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return form as Form;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['forms'] });
      queryClient.invalidateQueries({ queryKey: ['forms', variables.id] });
    },
  });
}

// Delete form
export function useDeleteForm() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (formId: string) => {
      const { error } = await supabase
        .from('forms')
        .delete()
        .eq('id', formId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forms'] });
    },
  });
}

// Create element
export function useCreateElement() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: {
      form_id: string;
      type: FormElementType;
      title: string;
      description?: string;
      required?: boolean;
      settings?: Record<string, unknown>;
      sort_order: number;
    }) => {
      const insertData = {
        form_id: data.form_id,
        type: data.type,
        title: data.title,
        description: data.description || null,
        required: data.required || false,
        settings: (data.settings || null) as Record<string, unknown> | null,
        sort_order: data.sort_order,
      };
      
      const { data: element, error } = await supabase
        .from('form_elements')
        .insert(insertData as never)
        .select()
        .single();
      
      if (error) throw error;
      return element as FormElement;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['forms', variables.form_id] });
    },
  });
}

// Update element
export function useUpdateElement() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, form_id, ...data }: {
      id: string;
      form_id: string;
      title?: string;
      description?: string;
      required?: boolean;
      settings?: Record<string, unknown>;
    }) => {
      const updateData = {
        ...(data.title !== undefined && { title: data.title }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.required !== undefined && { required: data.required }),
        ...(data.settings !== undefined && { settings: data.settings as Record<string, unknown> | null }),
      };
      
      const { data: element, error } = await supabase
        .from('form_elements')
        .update(updateData as never)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return element as FormElement;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['forms', variables.form_id] });
    },
  });
}

// Delete element
export function useDeleteElement() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, form_id }: { id: string; form_id: string }) => {
      const { error } = await supabase
        .from('form_elements')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['forms', variables.form_id] });
    },
  });
}

// Reorder elements
export function useReorderElements() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ form_id, elements }: { form_id: string; elements: { id: string; sort_order: number }[] }) => {
      // Update each element's sort_order
      const updates = elements.map(({ id, sort_order }) =>
        supabase
          .from('form_elements')
          .update({ sort_order })
          .eq('id', id)
      );
      
      await Promise.all(updates);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['forms', variables.form_id] });
    },
  });
}
