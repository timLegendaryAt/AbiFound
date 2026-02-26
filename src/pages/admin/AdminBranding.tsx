import { useState, useEffect, useRef } from 'react';
import { SettingsLayout } from '@/components/SettingsLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { adminSections } from '@/config/adminSections';
import { Upload, X } from 'lucide-react';

export default function AdminBranding() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [logoLight, setLogoLight] = useState('');
  const [logoDark, setLogoDark] = useState('');
  const [brandPrimaryColor, setBrandPrimaryColor] = useState('#6366f1');
  const [brandFontFamily, setBrandFontFamily] = useState('');
  const lightInputRef = useRef<HTMLInputElement>(null);
  const darkInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function fetchSettings() {
      try {
        const { data, error } = await supabase
          .from('app_settings')
          .select('*')
          .in('key', ['logo_light', 'logo_dark', 'brand_primary_color', 'brand_font_family']);

        if (error) throw error;

        data?.forEach((setting) => {
          if (setting.key === 'logo_light') setLogoLight(setting.value || '');
          if (setting.key === 'logo_dark') setLogoDark(setting.value || '');
          if (setting.key === 'brand_primary_color' && setting.value) setBrandPrimaryColor(setting.value);
          if (setting.key === 'brand_font_family' && setting.value) setBrandFontFamily(setting.value);
        });
      } catch (error) {
        console.error('Error fetching settings:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchSettings();
  }, []);

  const handleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'light' | 'dark'
  ) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    const setLogo = type === 'light' ? setLogoLight : setLogoDark;

    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `branding/${type}-logo-${crypto.randomUUID()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      setLogo(publicUrl);
      toast({ title: 'Logo uploaded', description: 'Click Save to apply.' });
    } catch (error) {
      console.error('Error uploading logo:', error);
      toast({ title: 'Upload failed', variant: 'destructive' });
    }
  };

  const upsertSetting = async (key: string, value: string) => {
    const { data: existing } = await supabase
      .from('app_settings')
      .select('id')
      .eq('key', key)
      .single();

    if (existing) {
      await supabase.from('app_settings').update({ value }).eq('key', key);
    } else {
      await supabase.from('app_settings').insert({ key, value });
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await Promise.all([
        upsertSetting('logo_light', logoLight),
        upsertSetting('logo_dark', logoDark),
        upsertSetting('brand_primary_color', brandPrimaryColor),
        upsertSetting('brand_font_family', brandFontFamily),
      ]);

      // Sync logos to company
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('user_id', user?.id)
        .single();

      if (profile?.company_id) {
        await supabase
          .from('companies')
          .update({
            logo_light_url: logoLight || null,
            logo_dark_url: logoDark || null,
          })
          .eq('id', profile.company_id);

        try {
          const { data: syncResult, error: syncError } = await supabase.functions.invoke(
            'send-company-branding',
            { body: { company_id: profile.company_id } }
          );

          if (syncError) {
            toast({ title: 'Saved', description: 'Branding saved but failed to sync to investors.' });
          } else if (syncResult?.skipped) {
            toast({ title: 'Saved', description: 'Branding updated.' });
          } else {
            toast({ title: 'Saved', description: 'Branding synced to investors.' });
          }
        } catch {
          toast({ title: 'Saved', description: 'Branding saved but sync failed.' });
        }
      } else {
        toast({ title: 'Saved', description: 'Branding updated.' });
      }
    } catch (error) {
      console.error('Error saving:', error);
      toast({ title: 'Save failed', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <SettingsLayout sections={adminSections}>
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">Loading...</div>
        </div>
      </SettingsLayout>
    );
  }

  return (
    <SettingsLayout sections={adminSections}>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Branding</h1>

        {/* Logos */}
        <Card className="max-w-md">
          <CardContent className="pt-6 space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-medium">Light Mode Logo</p>
              <div className="flex items-center gap-3">
                <div className="w-24 h-12 border rounded bg-background flex items-center justify-center overflow-hidden">
                  {logoLight ? (
                    <img src={logoLight} alt="Light logo" className="max-w-full max-h-full object-contain" />
                  ) : (
                    <span className="text-xs text-muted-foreground">None</span>
                  )}
                </div>
                <input ref={lightInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e, 'light')} />
                <Button size="sm" variant="outline" onClick={() => lightInputRef.current?.click()}>
                  <Upload className="h-3 w-3 mr-1" /> Upload
                </Button>
                {logoLight && (
                  <Button size="sm" variant="ghost" onClick={() => setLogoLight('')}>
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Dark Mode Logo</p>
              <div className="flex items-center gap-3">
                <div className="w-24 h-12 border rounded bg-foreground/5 flex items-center justify-center overflow-hidden">
                  {logoDark ? (
                    <img src={logoDark} alt="Dark logo" className="max-w-full max-h-full object-contain" />
                  ) : (
                    <span className="text-xs text-muted-foreground">None</span>
                  )}
                </div>
                <input ref={darkInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e, 'dark')} />
                <Button size="sm" variant="outline" onClick={() => darkInputRef.current?.click()}>
                  <Upload className="h-3 w-3 mr-1" /> Upload
                </Button>
                {logoDark && (
                  <Button size="sm" variant="ghost" onClick={() => setLogoDark('')}>
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Brand Tokens */}
        <Card className="max-w-md">
          <CardContent className="pt-6 space-y-4">
            <p className="text-sm font-medium">Design Tokens</p>
            <p className="text-xs text-muted-foreground">These tokens are injected into AI-generated AutoMagic designs.</p>

            <div className="space-y-2">
              <Label htmlFor="brand-color">Primary Color</Label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={brandPrimaryColor}
                  onChange={(e) => setBrandPrimaryColor(e.target.value)}
                  className="w-10 h-10 rounded border cursor-pointer"
                />
                <Input
                  id="brand-color"
                  value={brandPrimaryColor}
                  onChange={(e) => setBrandPrimaryColor(e.target.value)}
                  placeholder="#6366f1"
                  className="max-w-[140px] font-mono text-sm"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="brand-font">Font Family</Label>
              <Input
                id="brand-font"
                value={brandFontFamily}
                onChange={(e) => setBrandFontFamily(e.target.value)}
                placeholder="e.g. Inter, Roboto, Georgia"
              />
            </div>
          </CardContent>
        </Card>

        <Button onClick={handleSave} disabled={isSaving} className="w-full max-w-md">
          {isSaving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </SettingsLayout>
  );
}
