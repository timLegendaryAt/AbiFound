import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { 
  useForm, 
  useCreateElement, 
  useDeleteElement, 
  useReorderElements,
  useUpdateElement,
  useUpdateForm,
  FormElementType 
} from '@/hooks/useForms';
import { getElementConfig } from './formTypes';
import { FormElementsSidebar } from './FormElementsSidebar';
import { FormSlidePreview } from './FormSlidePreview';
import { FormBuilderToolbar } from './FormBuilderToolbar';
import { FormNavigation } from './FormNavigation';
import { FormDesignSettings } from './FormDesignPopover';

export function FormBuilder() {
  const { formId } = useParams<{ formId: string }>();
  const navigate = useNavigate();
  const { company } = useAuth();
  const { data: form, isLoading, error } = useForm(formId);
  const createElement = useCreateElement();
  const deleteElement = useDeleteElement();
  const reorderElements = useReorderElements();
  const updateElement = useUpdateElement();
  const updateForm = useUpdateForm();
  const [companyLogoLight, setCompanyLogoLight] = useState<string | null>(null);
  const [companyLogoDark, setCompanyLogoDark] = useState<string | null>(null);

  useEffect(() => {
    if (!company?.id) return;
    supabase.from('companies').select('logo_light_url, logo_dark_url').eq('id', company.id).single()
      .then(({ data }) => {
        if (data) {
          setCompanyLogoLight(data.logo_light_url);
          setCompanyLogoDark(data.logo_dark_url);
        }
      });
  }, [company?.id]);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  // Select first element by default
  useEffect(() => {
    if (form?.form_elements?.length && !selectedElementId) {
      setSelectedElementId(form.form_elements[0].id);
    }
  }, [form, selectedElementId]);

  if (isLoading) {
    return (
      <div className="h-full flex">
        <div className="w-64 border-r p-3">
          <Skeleton className="h-9 w-full mb-3" />
          <div className="space-y-2">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        </div>
        <div className="flex-1 flex flex-col">
          <Skeleton className="h-14 w-full" />
          <div className="flex-1 flex items-center justify-center p-8">
            <Skeleton className="h-64 w-full max-w-lg" />
          </div>
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-lg font-semibold">Form not found</h2>
          <p className="text-muted-foreground mb-4">The form you're looking for doesn't exist.</p>
          <button onClick={() => navigate('/admin/forms')} className="text-primary underline">
            Back to Forms
          </button>
        </div>
      </div>
    );
  }

  const elements = form.form_elements || [];
  const selectedElement = elements.find(e => e.id === selectedElementId) || null;
  const currentIndex = selectedElement ? elements.findIndex(e => e.id === selectedElement.id) : -1;
  const designSettings = ((form.settings as Record<string, unknown>)?.design || {}) as FormDesignSettings;

  const handleAddElement = async (type: FormElementType) => {
    const config = getElementConfig(type);
    if (!config) return;
    try {
      const newElement = await createElement.mutateAsync({
        form_id: form.id,
        type,
        title: config.defaultTitle,
        sort_order: elements.length,
      });
      setSelectedElementId(newElement.id);
      toast.success('Element added');
    } catch {
      toast.error('Failed to add element');
    }
  };

  const handleDeleteElement = async (elementId: string) => {
    try {
      await deleteElement.mutateAsync({ id: elementId, form_id: form.id });
      const deletedIndex = elements.findIndex(e => e.id === elementId);
      if (selectedElementId === elementId) {
        if (elements.length > 1) {
          const nextIndex = deletedIndex === elements.length - 1 ? deletedIndex - 1 : deletedIndex;
          const nextElement = elements.filter(e => e.id !== elementId)[nextIndex];
          setSelectedElementId(nextElement?.id || null);
        } else {
          setSelectedElementId(null);
        }
      }
      toast.success('Element deleted');
    } catch {
      toast.error('Failed to delete element');
    }
  };

  const handleReorder = async (activeId: string, overId: string) => {
    const oldIndex = elements.findIndex(e => e.id === activeId);
    const newIndex = elements.findIndex(e => e.id === overId);
    if (oldIndex === -1 || newIndex === -1) return;
    const reorderedElements = [...elements];
    const [movedElement] = reorderedElements.splice(oldIndex, 1);
    reorderedElements.splice(newIndex, 0, movedElement);
    const updates = reorderedElements.map((el, index) => ({ id: el.id, sort_order: index }));
    try {
      await reorderElements.mutateAsync({ form_id: form.id, elements: updates });
    } catch {
      toast.error('Failed to reorder elements');
    }
  };

  const handleUpdateElement = (updates: Record<string, unknown>) => {
    if (!selectedElement) return;
    updateElement.mutate({
      id: selectedElement.id,
      form_id: form.id,
      ...updates,
    } as never);
  };

  const handleDesignUpdate = (design: FormDesignSettings) => {
    updateForm.mutate({
      id: form.id,
      settings: { ...((form.settings as Record<string, unknown>) || {}), design },
    });
  };

  const handlePrev = () => {
    if (currentIndex > 0) setSelectedElementId(elements[currentIndex - 1].id);
  };

  const handleNext = () => {
    if (currentIndex < elements.length - 1) setSelectedElementId(elements[currentIndex + 1].id);
  };

  return (
    <div className="h-full flex flex-col">
      <FormBuilderToolbar
        form={form}
        designSettings={designSettings}
        onDesignUpdate={handleDesignUpdate}
      />
      
      <div className="flex-1 flex min-h-0">
        <FormElementsSidebar
          elements={elements}
          selectedElement={selectedElement}
          selectedId={selectedElementId}
          onSelect={setSelectedElementId}
          onAdd={handleAddElement}
          onReorder={handleReorder}
          onDelete={handleDeleteElement}
          onUpdateElement={handleUpdateElement}
        />
        
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 flex items-center justify-center p-8 bg-muted/30 overflow-auto">
            <FormSlidePreview element={selectedElement} designSettings={designSettings} companyLogoLight={companyLogoLight} companyLogoDark={companyLogoDark} />
          </div>
          
          <FormNavigation
            current={currentIndex + 1}
            total={elements.length}
            onPrev={handlePrev}
            onNext={handleNext}
          />
        </div>
      </div>
    </div>
  );
}
