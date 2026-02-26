import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';

const SETTING_KEY = 'canvas_visual_preference_preset';

const presets = [
  { value: '1', title: 'Preset 1', description: 'Text-heavy, structured grids, and high-fidelity detail.' },
  { value: '2', title: 'Preset 2', description: 'Image-heavy, color-coded clusters, and spatial mapping.' },
  { value: '3', title: 'Preset 3', description: 'Minimalist, bold iconography, and high-contrast headlines.' },
];

export function PreferencePresets() {
  const [selected, setSelected] = useState<string>('');
  const [saved, setSaved] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', SETTING_KEY)
        .maybeSingle();
      if (data?.value) {
        setSelected(data.value);
        setSaved(data.value);
      }
      setLoading(false);
    })();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    const { error } = saved
      ? await supabase.from('app_settings').update({ value: selected }).eq('key', SETTING_KEY)
      : await supabase.from('app_settings').insert({ key: SETTING_KEY, value: selected });

    setSaving(false);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setSaved(selected);
      toast({ title: 'Saved', description: 'Default visual preference updated.' });
    }
  };

  if (loading) {
    return <div className="flex items-center gap-2 text-muted-foreground py-8"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;
  }

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground">Set the system-wide default visual preference preset for the canvas.</p>

      <RadioGroup value={selected} onValueChange={setSelected} className="grid gap-4 md:grid-cols-3">
        {presets.map((p) => (
          <Label key={p.value} htmlFor={`preset-${p.value}`} className="cursor-pointer">
            <Card className={`transition-colors ${selected === p.value ? 'border-primary ring-2 ring-primary/20' : 'hover:border-primary/50'}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-3">
                  <RadioGroupItem value={p.value} id={`preset-${p.value}`} />
                  <CardTitle className="text-lg">{p.title}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{p.description}</p>
              </CardContent>
            </Card>
          </Label>
        ))}
      </RadioGroup>

      <Button onClick={handleSave} disabled={saving || !selected || selected === saved}>
        {saving ? 'Saving…' : 'Save Default'}
      </Button>
    </div>
  );
}
