import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Paintbrush } from 'lucide-react';

export interface FormDesignSettings {
  titleFont?: string;
  titleSize?: string;
  descriptionFont?: string;
  descriptionSize?: string;
  backgroundColor?: string;
  buttonColor?: string;
  buttonRadius?: string;
}

interface FormDesignPopoverProps {
  settings: FormDesignSettings;
  onUpdate: (settings: FormDesignSettings) => void;
}

const FONT_OPTIONS = [
  { value: 'inherit', label: 'Default' },
  { value: 'serif', label: 'Serif' },
  { value: 'sans-serif', label: 'Sans Serif' },
  { value: 'monospace', label: 'Monospace' },
  { value: "'Georgia', serif", label: 'Georgia' },
  { value: "'Courier New', monospace", label: 'Courier' },
];

const SIZE_OPTIONS = [
  { value: 'sm', label: 'Small' },
  { value: 'base', label: 'Medium' },
  { value: 'lg', label: 'Large' },
  { value: 'xl', label: 'Extra Large' },
  { value: '2xl', label: '2XL' },
];

const BG_PRESETS = [
  { value: 'transparent', label: 'None', color: 'transparent' },
  { value: 'hsl(var(--background))', label: 'Default', color: 'hsl(var(--background))' },
  { value: 'hsl(var(--muted))', label: 'Muted', color: 'hsl(var(--muted))' },
  { value: 'hsl(var(--accent))', label: 'Accent', color: 'hsl(var(--accent))' },
  { value: '#f0f9ff', label: 'Sky', color: '#f0f9ff' },
  { value: '#fdf2f8', label: 'Pink', color: '#fdf2f8' },
  { value: '#f0fdf4', label: 'Green', color: '#f0fdf4' },
  { value: '#fffbeb', label: 'Amber', color: '#fffbeb' },
];

const RADIUS_OPTIONS = [
  { value: '0', label: 'None' },
  { value: '0.25rem', label: 'Small' },
  { value: '0.5rem', label: 'Medium' },
  { value: '9999px', label: 'Full' },
];

export function FormDesignPopover({ settings, onUpdate }: FormDesignPopoverProps) {
  const update = (key: keyof FormDesignSettings, value: string) => {
    onUpdate({ ...settings, [key]: value });
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon">
          <Paintbrush className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="end">
        <Tabs defaultValue="type" className="w-full">
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="type" className="text-xs">Type</TabsTrigger>
            <TabsTrigger value="background" className="text-xs">Background</TabsTrigger>
            <TabsTrigger value="button" className="text-xs">Button</TabsTrigger>
          </TabsList>

          <TabsContent value="type" className="space-y-3 mt-3">
            <div className="space-y-1">
              <Label className="text-xs">Title Font</Label>
              <Select value={settings.titleFont || 'inherit'} onValueChange={(v) => update('titleFont', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FONT_OPTIONS.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Title Size</Label>
              <Select value={settings.titleSize || 'xl'} onValueChange={(v) => update('titleSize', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SIZE_OPTIONS.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description Font</Label>
              <Select value={settings.descriptionFont || 'inherit'} onValueChange={(v) => update('descriptionFont', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FONT_OPTIONS.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description Size</Label>
              <Select value={settings.descriptionSize || 'sm'} onValueChange={(v) => update('descriptionSize', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SIZE_OPTIONS.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </TabsContent>

          <TabsContent value="background" className="space-y-3 mt-3">
            <Label className="text-xs">Background Color</Label>
            <div className="grid grid-cols-4 gap-2">
              {BG_PRESETS.map(preset => (
                <button
                  key={preset.value}
                  onClick={() => update('backgroundColor', preset.value)}
                  className={`h-10 rounded-md border-2 transition-colors ${
                    settings.backgroundColor === preset.value ? 'border-primary' : 'border-border'
                  }`}
                  style={{ backgroundColor: preset.color }}
                  title={preset.label}
                />
              ))}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Custom Color</Label>
              <Input
                type="color"
                value={settings.backgroundColor || '#ffffff'}
                onChange={(e) => update('backgroundColor', e.target.value)}
                className="h-8 w-full cursor-pointer"
              />
            </div>
          </TabsContent>

          <TabsContent value="button" className="space-y-3 mt-3">
            <div className="space-y-1">
              <Label className="text-xs">Button Color</Label>
              <Input
                type="color"
                value={settings.buttonColor || '#000000'}
                onChange={(e) => update('buttonColor', e.target.value)}
                className="h-8 w-full cursor-pointer"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Border Radius</Label>
              <Select value={settings.buttonRadius || '0.5rem'} onValueChange={(v) => update('buttonRadius', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {RADIUS_OPTIONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="mt-2">
              <Label className="text-xs mb-1 block">Preview</Label>
              <Button
                className="w-full"
                style={{
                  backgroundColor: settings.buttonColor || undefined,
                  borderRadius: settings.buttonRadius || undefined,
                }}
              >
                Continue
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}
