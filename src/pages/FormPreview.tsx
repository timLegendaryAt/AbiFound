import { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useForm, FormElement } from '@/hooks/useForms';
import { useSubmitForm } from '@/hooks/useFormSubmissions';
import { FormSlidePreview } from '@/components/forms/FormSlidePreview';
import { FormDesignSettings } from '@/components/forms/FormDesignPopover';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { PartyPopper } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

export default function FormPreview() {
  const { formId } = useParams<{ formId: string }>();
  const [searchParams] = useSearchParams();
  const companyId = searchParams.get('company') || undefined;
  const { data: form, isLoading, error } = useForm(formId);
  const submitForm = useSubmitForm();
  const storageKey = `form-progress-${formId}-${companyId || 'anon'}`;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, string | string[]>>({});
  const [submitted, setSubmitted] = useState(false);
  const [restored, setRestored] = useState(false);
  const [companyLogoLight, setCompanyLogoLight] = useState<string | null>(null);
  const [companyLogoDark, setCompanyLogoDark] = useState<string | null>(null);
  const [logoFiles, setLogoFiles] = useState<Record<string, { light?: File | null; dark?: File | null }>>({});

  // Restore saved progress on mount
  useEffect(() => {
    if (!formId) return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const { responses: r, currentIndex: i } = JSON.parse(saved);
        if (r) setResponses(r);
        if (typeof i === 'number') setCurrentIndex(i);
      }
    } catch {}
    setRestored(true);
  }, [storageKey, formId]);

  // Save progress on every change
  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ responses, currentIndex }));
    } catch {}
  }, [responses, currentIndex, storageKey, restored]);

  useEffect(() => {
    if (!companyId) return;
    supabase.from('companies').select('logo_light_url, logo_dark_url').eq('id', companyId).single()
      .then(({ data }) => {
        if (data) {
          setCompanyLogoLight(data.logo_light_url);
          setCompanyLogoDark(data.logo_dark_url);
        }
      });
  }, [companyId]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30">
        <Skeleton className="h-80 w-full max-w-lg" />
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30">
        <p className="text-muted-foreground">Form not found.</p>
      </div>
    );
  }

  const elements = form.form_elements || [];
  const designSettings = ((form.settings as Record<string, unknown>)?.design || {}) as FormDesignSettings;
  const currentElement: FormElement | null = elements[currentIndex] || null;

  const handleChange = (elementId: string, value: string | string[]) => {
    setResponses((prev) => ({ ...prev, [elementId]: value }));
  };

  const handleFileSelect = (elementId: string, type: 'light' | 'dark', file: File | null) => {
    setLogoFiles((prev) => ({
      ...prev,
      [elementId]: { ...prev[elementId], [type]: file },
    }));
  };

  const uploadLogos = async (cId: string) => {
    for (const el of elements) {
      if (el.type !== 'logo_upload') continue;
      const files = logoFiles[el.id];
      if (!files) continue;

      const uploads: { type: 'light' | 'dark'; file: File }[] = [];
      if (files.light) uploads.push({ type: 'light', file: files.light });
      if (files.dark) uploads.push({ type: 'dark', file: files.dark });

      const updateData: Record<string, string> = {};
      for (const { type, file } of uploads) {
        const ext = file.name.split('.').pop();
        const path = `company/${cId}/${type}-logo-${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, { upsert: true });
        if (uploadError) { console.error('Logo upload error:', uploadError); continue; }
        const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path);
        updateData[type === 'light' ? 'logo_light_url' : 'logo_dark_url'] = publicUrl;
      }

      if (Object.keys(updateData).length > 0) {
        await supabase.from('companies').update(updateData).eq('id', cId);
      }
    }
  };

  const handleContinue = async () => {
    if (!currentElement) return;

    // Validate required — skip layout and logo_upload types
    if (currentElement.required && !['screen', 'hang_screen', 'exit_screen', 'logo_upload'].includes(currentElement.type)) {
      const val = responses[currentElement.id];
      if (!val || (Array.isArray(val) && val.length === 0) || val === '') {
        toast({ title: 'Required', description: 'Please fill out this field before continuing.', variant: 'destructive' });
        return;
      }
    }

    // If last element or exit_screen, submit
    if (currentIndex >= elements.length - 1 || currentElement.type === 'exit_screen') {
      let respondentEmail: string | undefined;
      let respondentName: string | undefined;
      elements.forEach((el) => {
        const v = responses[el.id];
        if (el.type === 'email' && typeof v === 'string') respondentEmail = v;
        if (el.type === 'first_name' && typeof v === 'string') {
          respondentName = v;
        }
        if (el.type === 'last_name' && typeof v === 'string') {
          respondentName = respondentName ? `${respondentName} ${v}` : v;
        }
      });

      try {
        await submitForm.mutateAsync({
          form_id: form.id,
          responses,
          respondent_email: respondentEmail,
          respondent_name: respondentName,
          company_id: companyId,
        });

        // Upload logos if any
        if (companyId) {
          await uploadLogos(companyId);
        }

        // If this is a partnership signup form, create partner company
        const isPartnershipForm = form.name?.toLowerCase().includes('partnership') ||
          (form.settings as Record<string, unknown>)?.is_partnership_form === true;
        if (isPartnershipForm) {
          try {
            // Get the submission ID from the most recent insert
            const { data: latestSub } = await supabase
              .from('form_submissions')
              .select('id')
              .eq('form_id', form.id)
              .order('submitted_at', { ascending: false })
              .limit(1)
              .single();

            if (latestSub) {
              await supabase.functions.invoke('submit-partner-signup', {
                body: {
                  submission_id: latestSub.id,
                  form_id: form.id,
                  responses,
                  form_elements: elements,
                },
              });
            }
          } catch (partnerErr) {
            console.error('Partner signup error (non-blocking):', partnerErr);
          }
        }

        localStorage.removeItem(storageKey);
        setSubmitted(true);
      } catch {
        toast({ title: 'Error', description: 'Failed to submit form. Please try again.', variant: 'destructive' });
      }
      return;
    }

    setCurrentIndex((i) => i + 1);
  };

  const handlePrev = () => {
    if (currentIndex > 0) setCurrentIndex((i) => i - 1);
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: designSettings.backgroundColor || undefined }}>
        <div className="text-center space-y-4 p-8">
          <PartyPopper className="h-16 w-16 text-primary mx-auto" />
          <h2 className="text-2xl font-bold">Thank you!</h2>
          <p className="text-muted-foreground">Your response has been recorded.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: designSettings.backgroundColor || undefined }}>
      <div className="flex-1 flex items-center justify-center p-8">
        <FormSlidePreview
          element={currentElement}
          designSettings={designSettings}
          value={currentElement ? responses[currentElement.id] : undefined}
          onChange={currentElement ? (val) => handleChange(currentElement.id, val) : undefined}
          onContinue={handleContinue}
          companyLogoLight={companyLogoLight}
          companyLogoDark={companyLogoDark}
          onFileSelect={handleFileSelect}
          logoFiles={currentElement ? logoFiles[currentElement.id] : undefined}
        />
      </div>

      {elements.length > 1 && (
        <div className="flex items-center justify-center gap-4 py-6">
          <Button variant="outline" size="icon" onClick={handlePrev} disabled={currentIndex === 0}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground">
            {currentIndex + 1} / {elements.length}
          </span>
        </div>
      )}
    </div>
  );
}
