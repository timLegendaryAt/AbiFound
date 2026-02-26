import { useState, useEffect, useRef } from 'react';
import { Upload, X, Building2, Mail, Copy, Check } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export default function SettingsCompany() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    logo_light_url: '',
    logo_dark_url: '',
    tag: '',
  });
  const [companyEmail, setCompanyEmail] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [tagError, setTagError] = useState<string | null>(null);

  const lightInputRef = useRef<HTMLInputElement>(null);
  const darkInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function fetchCompanyData() {
      if (!user) return;

      try {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('company_id, company_role')
          .eq('user_id', user.id)
          .single();

        if (profileError) throw profileError;

        if (!profile?.company_id) {
          setIsLoading(false);
          return;
        }

        setCompanyId(profile.company_id);
        const editableRoles = ['owner', 'admin'];
        setCanEdit(editableRoles.includes(profile.company_role || ''));

        const { data: company, error: companyError } = await supabase
          .from('companies')
          .select('name, logo_light_url, logo_dark_url, tag, company_email')
          .eq('id', profile.company_id)
          .single();

        if (companyError) throw companyError;

        if (company) {
          setFormData({
            name: company.name || '',
            logo_light_url: company.logo_light_url || '',
            logo_dark_url: company.logo_dark_url || '',
            tag: company.tag || '',
          });
          setCompanyEmail((company as any).company_email || null);
        }
      } catch (error) {
        console.error('Error fetching company data:', error);
        toast({ title: 'Error', description: 'Failed to load company data', variant: 'destructive' });
      } finally {
        setIsLoading(false);
      }
    }

    fetchCompanyData();
  }, [user, toast]);

  const handleSave = async () => {
    if (!user || !companyId || !canEdit) return;

    if (formData.tag) {
      if (!/^[a-zA-Z0-9-]+$/.test(formData.tag)) {
        setTagError('Only letters, numbers, and hyphens allowed');
        return;
      }
      if (formData.tag.length < 3 || formData.tag.length > 30) {
        setTagError('Tag must be 3-30 characters');
        return;
      }
    }
    setTagError(null);

    setIsSaving(true);
    try {
      const { error: companyError } = await supabase
        .from('companies')
        .update({
          name: formData.name,
          logo_light_url: formData.logo_light_url || null,
          logo_dark_url: formData.logo_dark_url || null,
          tag: formData.tag || null,
        })
        .eq('id', companyId);

      if (companyError) {
        if (companyError.code === '23505') {
          setTagError('This tag is already taken');
          throw new Error('Tag already taken');
        }
        throw companyError;
      }

      try {
        const { data: syncResult, error: syncError } = await supabase.functions.invoke(
          'send-company-branding',
          { body: { company_id: companyId } }
        );

        if (syncError) {
          console.error('Error syncing branding to AbiVC:', syncError);
          toast({ title: 'Company saved', description: 'Branding saved locally but failed to sync to investors.' });
        } else if (syncResult?.skipped) {
          toast({ title: 'Success', description: 'Company branding updated successfully' });
        } else {
          toast({ title: 'Success', description: 'Company branding synced to investors' });
        }
      } catch (syncErr) {
        console.error('Error calling send-company-branding:', syncErr);
        toast({ title: 'Company saved', description: 'Branding saved locally but sync to investors failed.' });
      }
    } catch (error: any) {
      console.error('Error updating company:', error);
      if (error.message !== 'Tag already taken') {
        toast({ title: 'Error', description: 'Failed to update company branding', variant: 'destructive' });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'light' | 'dark') => {
    const file = e.target.files?.[0];
    if (!file || !user || !companyId) return;

    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `company/${companyId}/${type}-logo-${crypto.randomUUID()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      if (type === 'light') {
        setFormData((prev) => ({ ...prev, logo_light_url: publicUrl }));
      } else {
        setFormData((prev) => ({ ...prev, logo_dark_url: publicUrl }));
      }

      toast({ title: 'Logo uploaded', description: 'Click Save to apply changes.' });
    } catch (error) {
      console.error('Error uploading logo:', error);
      toast({ title: 'Error', description: 'Failed to upload logo', variant: 'destructive' });
    } finally {
      setIsUploading(false);
    }
  };

  const clearLogo = (type: 'light' | 'dark') => {
    if (type === 'light') {
      setFormData((prev) => ({ ...prev, logo_light_url: '' }));
    } else {
      setFormData((prev) => ({ ...prev, logo_dark_url: '' }));
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!companyId) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Company Branding</h1>
        <Card className="max-w-2xl">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">You are not associated with a company yet.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Company Branding</h1>
        {!canEdit && (
          <span className="text-sm text-muted-foreground bg-muted px-3 py-1 rounded-full">View only</span>
        )}
      </div>
      
      <Card className="max-w-2xl">
        <CardContent className="pt-6 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="company_name">Company Name</Label>
            <Input
              id="company_name"
              value={formData.name}
              onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
              disabled={!canEdit}
              className={!canEdit ? 'bg-muted' : ''}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="company_tag">Company Tag</Label>
            <div className="flex items-center gap-1">
              <span className="text-muted-foreground">//</span>
              <Input
                id="company_tag"
                value={formData.tag}
                onChange={(e) => {
                  setTagError(null);
                  setFormData((prev) => ({ ...prev, tag: e.target.value.replace(/[^a-zA-Z0-9-]/g, '') }));
                }}
                placeholder="acme"
                disabled={!canEdit}
                className={!canEdit ? 'bg-muted flex-1' : 'flex-1'}
              />
            </div>
            {tagError && <p className="text-sm text-destructive">{tagError}</p>}
            <p className="text-xs text-muted-foreground">Reference this company with //{formData.tag || 'companytag'}</p>
          </div>

          {companyEmail && (
            <div className="space-y-2">
              <Label>Company Email</Label>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 flex-1 rounded-md border border-input bg-muted px-3 py-2 text-sm">
                  <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-foreground">{companyEmail}</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(companyEmail);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Emails sent to this address appear in your communications board. Use it in meeting invites and email signatures.
              </p>
            </div>
          )}

          <div className="space-y-4">
            <Label className="text-base font-medium">Company Logos</Label>
            
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Light Mode Logo</Label>
              <div className="flex items-center gap-3">
                <div className="h-12 w-24 rounded-md border bg-white flex items-center justify-center overflow-hidden">
                  {formData.logo_light_url ? (
                    <img src={formData.logo_light_url} alt="Light mode logo" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-xs text-muted-foreground">No logo</span>
                  )}
                </div>
                {canEdit && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => lightInputRef.current?.click()} disabled={isUploading}>
                      <Upload className="h-4 w-4 mr-2" />Upload
                    </Button>
                    {formData.logo_light_url && (
                      <Button variant="ghost" size="sm" onClick={() => clearLogo('light')}><X className="h-4 w-4" /></Button>
                    )}
                    <Input ref={lightInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleLogoUpload(e, 'light')} disabled={isUploading} />
                  </>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Dark Mode Logo</Label>
              <div className="flex items-center gap-3">
                <div className="h-12 w-24 rounded-md border bg-zinc-900 flex items-center justify-center overflow-hidden">
                  {formData.logo_dark_url ? (
                    <img src={formData.logo_dark_url} alt="Dark mode logo" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-xs text-zinc-500">No logo</span>
                  )}
                </div>
                {canEdit && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => darkInputRef.current?.click()} disabled={isUploading}>
                      <Upload className="h-4 w-4 mr-2" />Upload
                    </Button>
                    {formData.logo_dark_url && (
                      <Button variant="ghost" size="sm" onClick={() => clearLogo('dark')}><X className="h-4 w-4" /></Button>
                    )}
                    <Input ref={darkInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleLogoUpload(e, 'dark')} disabled={isUploading} />
                  </>
                )}
              </div>
            </div>
          </div>

          {canEdit && (
            <Button onClick={handleSave} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Changes'}</Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
