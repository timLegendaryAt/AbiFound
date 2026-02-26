import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useOnboardingStatus } from '@/hooks/useOnboardingStatus';
import { useForm, FormElement } from '@/hooks/useForms';
import { useSubmitForm } from '@/hooks/useFormSubmissions';
import { FormSlidePreview } from '@/components/forms/FormSlidePreview';
import { FormDesignSettings } from '@/components/forms/FormDesignPopover';
import { Button } from '@/components/ui/button';
import { ArrowLeft, X } from 'lucide-react';
import { ImpersonationBanner } from '@/components/ImpersonationBanner';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';

export default function Onboarding() {
  const navigate = useNavigate();
  const { user, company, isImpersonating, isAdmin } = useAuth();
  const { completeOnboarding } = useOnboardingStatus();
  const submitFormMutation = useSubmitForm();

  // Fetch onboarding form ID from app_settings
  const { data: onboardingFormId, isLoading: loadingFormId } = useQuery({
    queryKey: ['app-setting', 'onboarding_form_id'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'onboarding_form_id')
        .maybeSingle();
      if (error) throw error;
      return data?.value || null;
    },
  });

  const { data: form, isLoading: loadingForm } = useForm(onboardingFormId || undefined);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, string | string[]>>({});
  const [restored, setRestored] = useState(false);
  const [companyLogoLight, setCompanyLogoLight] = useState<string | null>(null);
  const [companyLogoDark, setCompanyLogoDark] = useState<string | null>(null);
  const [logoFiles, setLogoFiles] = useState<Record<string, { light?: File | null; dark?: File | null }>>({});

  const storageKey = `form-progress-${onboardingFormId}-${company?.id || 'anon'}`;

  // Restore saved progress on mount
  useEffect(() => {
    if (!onboardingFormId) return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const { responses: r, currentIndex: i } = JSON.parse(saved);
        if (r) setResponses(r);
        if (typeof i === 'number') setCurrentIndex(i);
      }
    } catch {}
    setRestored(true);
  }, [storageKey, onboardingFormId]);

  // Save progress on every change
  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ responses, currentIndex }));
    } catch {}
  }, [responses, currentIndex, storageKey, restored]);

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

  const isLoading = loadingFormId || loadingForm;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-16">
        <div className="w-full max-w-2xl rounded-3xl border bg-background p-12">
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (!onboardingFormId || !form) {
    completeOnboarding.mutate(undefined, {
      onSuccess: () => navigate('/dashboard', { replace: true }),
    });
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Setting up your account...</p>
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
        if (el.type === 'first_name' && typeof v === 'string') respondentName = v;
        if (el.type === 'last_name' && typeof v === 'string') respondentName = respondentName ? `${respondentName} ${v}` : v;
      });

      try {
        await submitFormMutation.mutateAsync({
          form_id: form.id,
          responses,
          respondent_email: respondentEmail || user?.email,
          respondent_name: respondentName,
          company_id: company?.id,
        });

        // Upload logos if company exists
        if (company?.id) {
          await uploadLogos(company.id);
        }

        localStorage.removeItem(storageKey);

        // Await ingest sync before navigating to ensure data reaches AbiCore
        try {
          await supabase.functions.invoke('submit-founder-ingest', {
            body: {
              form_id: form.id,
              responses,
              elements: elements.map(el => ({ id: el.id, type: el.type, title: el.title })),
              company_id: company?.id,
            },
          });
        } catch (err) {
          console.error('Founder ingest submission error:', err);
        }

        completeOnboarding.mutate(undefined, {
          onSuccess: () => {
            window.location.href = '/report';
          },
        });
      } catch {
        toast({ title: 'Error', description: 'Failed to submit. Please try again.', variant: 'destructive' });
      }
      return;
    }

    setCurrentIndex((i) => i + 1);
  };

  const handlePrev = () => {
    if (currentIndex > 0) setCurrentIndex((i) => i - 1);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <ImpersonationBanner />
      {(isImpersonating || isAdmin) && (
        <button
          onClick={() => completeOnboarding.mutate(undefined, { onSuccess: () => navigate('/dashboard', { replace: true }) })}
          className={`absolute ${isImpersonating ? 'top-12' : 'top-3'} right-3 z-40 p-2 rounded-full hover:bg-muted transition-colors text-muted-foreground hover:text-foreground`}
          title="Skip onboarding"
        >
          <X className="h-5 w-5" />
        </button>
      )}
      <div className="flex-1 flex items-center justify-center p-16">
        <div
          className="w-full max-w-3xl rounded-3xl border bg-background overflow-hidden flex items-center justify-center"
          style={{ minHeight: '60vh', backgroundColor: designSettings.backgroundColor || undefined }}
        >
          <div className="w-full flex-1 flex items-center justify-center p-8">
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
        </div>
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
