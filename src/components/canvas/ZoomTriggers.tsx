import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

const SETTING_KEY = 'canvas_zoom_triggers';

export interface ZoomTrigger {
  id: string;
  name: string;
  description: string;
  zoomPercent: number;
  fadeStartPercent: number;
  fontSize?: number;
  enabled: boolean;
}

interface ZoomTriggersConfig {
  triggers: ZoomTrigger[];
}

const DEFAULT_CONFIG: ZoomTriggersConfig = {
  triggers: [
    {
      id: 'l2_show_name',
      name: 'Show L2 name label',
      description: 'Display the datapoint name to the right of the dot at this zoom level.',
      zoomPercent: 400,
      fadeStartPercent: 350,
      fontSize: 12,
      enabled: true,
    },
    {
      id: 'l2_show_score',
      name: 'Show L2 score in dot',
      description: 'Display the L2 score value inside the datapoint dot at this zoom level.',
      zoomPercent: 460,
      fadeStartPercent: 410,
      fontSize: 7,
      enabled: true,
    },
    {
      id: 'l2_show_description',
      name: 'Show L2 score description',
      description: 'Display the score reasoning text below the name label at this zoom level.',
      zoomPercent: 500,
      fadeStartPercent: 450,
      fontSize: 10,
      enabled: true,
    },
    {
      id: 'l2_automagic_expand',
      name: 'Show L2 AutoMagic element',
      description: 'Datapoint dots transition into the L2 AutoMagic visualization at this zoom level.',
      zoomPercent: 550,
      fadeStartPercent: 500,
      enabled: true,
    },
  ],
};

export function ZoomTriggers() {
  const [config, setConfig] = useState<ZoomTriggersConfig>(DEFAULT_CONFIG);
  const [savedJson, setSavedJson] = useState<string>('');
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
        try {
          const parsed = JSON.parse(data.value) as ZoomTriggersConfig;
          const mergedTriggers = DEFAULT_CONFIG.triggers.map(defaultTrigger => {
            const saved = parsed.triggers?.find(t => t.id === defaultTrigger.id);
            return saved ? { ...defaultTrigger, zoomPercent: saved.zoomPercent, fadeStartPercent: saved.fadeStartPercent ?? defaultTrigger.fadeStartPercent, fontSize: saved.fontSize ?? defaultTrigger.fontSize, enabled: saved.enabled } : defaultTrigger;
          });
          const merged = { triggers: mergedTriggers };
          setConfig(merged);
          setSavedJson(data.value);
        } catch {
          // Use defaults
        }
      }
      setLoading(false);
    })();
  }, []);

  const updateTrigger = (id: string, patch: Partial<ZoomTrigger>) => {
    setConfig(prev => ({
      ...prev,
      triggers: prev.triggers.map(t => (t.id === id ? { ...t, ...patch } : t)),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    const json = JSON.stringify(config);
    const { error } = savedJson
      ? await supabase.from('app_settings').update({ value: json }).eq('key', SETTING_KEY)
      : await supabase.from('app_settings').insert({ key: SETTING_KEY, value: json });

    setSaving(false);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setSavedJson(json);
      toast({ title: 'Saved', description: 'Zoom trigger settings updated.' });
    }
  };

  const isDirty = JSON.stringify(config) !== (savedJson || JSON.stringify(DEFAULT_CONFIG));

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground py-8">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold tracking-tight">Zoom Triggers</h2>
      <p className="text-muted-foreground">
        Configure zoom-level thresholds that trigger visual transitions on the canvas.
      </p>

      {config.triggers.map(trigger => (
        <Card key={trigger.id}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">{trigger.name}</CardTitle>
                <CardDescription className="mt-1">{trigger.description}</CardDescription>
              </div>
              <Switch
                checked={trigger.enabled}
                onCheckedChange={checked => updateTrigger(trigger.id, { enabled: checked })}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground whitespace-nowrap w-28">Fade in starts</span>
              <Slider
                min={100}
                max={1000}
                step={5}
                value={[trigger.fadeStartPercent]}
                onValueChange={([v]) => {
                  const clamped = Math.min(v, trigger.zoomPercent - 5);
                  updateTrigger(trigger.id, { fadeStartPercent: Math.max(100, clamped) });
                }}
                className="flex-1"
              />
              <div className="flex items-center gap-1">
                <Input
                  type="number"
                  min={100}
                  max={1000}
                  step={5}
                  value={trigger.fadeStartPercent}
                  onChange={e => {
                    const v = Math.max(100, Math.min(trigger.zoomPercent - 5, Number(e.target.value) || 100));
                    updateTrigger(trigger.id, { fadeStartPercent: v });
                  }}
                  className="w-20 h-8 text-sm"
                />
                <span className="text-sm text-muted-foreground">%</span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground whitespace-nowrap w-28">Fully visible at</span>
              <Slider
                min={100}
                max={1000}
                step={5}
                value={[trigger.zoomPercent]}
                onValueChange={([v]) => {
                  updateTrigger(trigger.id, {
                    zoomPercent: v,
                    fadeStartPercent: Math.min(trigger.fadeStartPercent, v - 5),
                  });
                }}
                className="flex-1"
              />
              <div className="flex items-center gap-1">
                <Input
                  type="number"
                  min={100}
                  max={1000}
                  step={5}
                  value={trigger.zoomPercent}
                  onChange={e => {
                    const v = Math.max(100, Math.min(1000, Number(e.target.value) || 100));
                    updateTrigger(trigger.id, {
                      zoomPercent: v,
                      fadeStartPercent: Math.min(trigger.fadeStartPercent, v - 5),
                    });
                  }}
                  className="w-20 h-8 text-sm"
                />
                <span className="text-sm text-muted-foreground">%</span>
              </div>
            </div>
            {trigger.fontSize != null && (
              <div className="flex items-center gap-4">
                <span className="text-sm text-muted-foreground whitespace-nowrap w-28">Font size</span>
                <Slider
                  min={4}
                  max={32}
                  step={1}
                  value={[trigger.fontSize]}
                  onValueChange={([v]) => updateTrigger(trigger.id, { fontSize: v })}
                  className="flex-1"
                />
                <div className="flex items-center gap-1">
                  <Input
                    type="number"
                    min={4}
                    max={32}
                    step={1}
                    value={trigger.fontSize}
                    onChange={e => {
                      const v = Math.max(4, Math.min(32, Number(e.target.value) || 12));
                      updateTrigger(trigger.id, { fontSize: v });
                    }}
                    className="w-20 h-8 text-sm"
                  />
                  <span className="text-sm text-muted-foreground">px</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ))}

      <Button onClick={handleSave} disabled={saving || !isDirty}>
        {saving ? 'Saving…' : 'Save'}
      </Button>
    </div>
  );
}
