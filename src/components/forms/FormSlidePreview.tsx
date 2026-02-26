import React, { useRef, useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { PartyPopper, ArrowRight, Upload, X, Mic } from 'lucide-react';
import { FormElement } from '@/hooks/useForms';
import { FormDesignSettings } from './FormDesignPopover';
import { useScribe, CommitStrategy } from '@elevenlabs/react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

interface FormSlidePreviewProps {
  element: FormElement | null;
  designSettings?: FormDesignSettings;
  value?: string | string[];
  onChange?: (value: string | string[]) => void;
  onContinue?: () => void;
  companyLogoLight?: string | null;
  companyLogoDark?: string | null;
  onFileSelect?: (elementId: string, type: 'light' | 'dark', file: File | null) => void;
  logoFiles?: { light?: File | null; dark?: File | null };
}

export function FormSlidePreview({ element, designSettings = {}, value, onChange, onContinue, companyLogoLight, companyLogoDark, onFileSelect, logoFiles }: FormSlidePreviewProps) {
  const isInteractive = !!onChange;
  const lightLogoRef = useRef<HTMLInputElement>(null);
  const darkLogoRef = useRef<HTMLInputElement>(null);
  const committedRef = useRef('');
  const [isListening, setIsListening] = useState(false);

  const scribe = useScribe({
    modelId: 'scribe_v2_realtime',
    commitStrategy: CommitStrategy.VAD,
    onPartialTranscript: (data) => {
      if (!onChange) return;
      const committed = committedRef.current;
      const next = committed ? `${committed} ${data.text}` : data.text;
      onChange(next);
    },
    onCommittedTranscript: (data) => {
      committedRef.current = committedRef.current
        ? `${committedRef.current} ${data.text}`
        : data.text;
      if (onChange) onChange(committedRef.current);
    },
  });

  const toggleListening = useCallback(async () => {
    if (isListening) {
      scribe.disconnect();
      setIsListening(false);
      return;
    }
    try {
      committedRef.current = (value as string) || '';
      const { data, error } = await supabase.functions.invoke('elevenlabs-scribe-token');
      if (error || !data?.token) throw new Error(error?.message || 'No token received');
      await scribe.connect({
        token: data.token,
        microphone: { echoCancellation: true, noiseSuppression: true },
      });
      setIsListening(true);
    } catch (e) {
      console.error('Speech-to-text error:', e);
      toast({ variant: 'destructive', title: 'Microphone error', description: e instanceof Error ? e.message : 'Could not start transcription' });
    }
  }, [isListening, value, scribe]);
  const titleStyle: React.CSSProperties = { fontFamily: designSettings.titleFont || undefined };
  const descStyle: React.CSSProperties = { fontFamily: designSettings.descriptionFont || undefined };
  const btnStyle: React.CSSProperties = {
    backgroundColor: designSettings.buttonColor || undefined,
    borderRadius: designSettings.buttonRadius || undefined,
  };
  const cardBg: React.CSSProperties = { backgroundColor: designSettings.backgroundColor || undefined };

  const getCustomPlaceholder = (type: string) => {
    const sp = (element?.settings as Record<string, unknown>)?.placeholder as string;
    if (sp) return sp;
    switch (type) {
      case 'email': return 'name@example.com';
      case 'website': return 'https://';
      case 'linkedin_profile': return 'https://linkedin.com/in/...';
      case 'first_name': return 'John';
      case 'last_name': return 'Doe';
      case 'business_name': return 'Acme Inc.';
      default: return 'Type your answer here...';
    }
  };

  const ContinueButton = () => (
    <div className="flex justify-end">
      <Button style={btnStyle} onClick={onContinue}>
        Continue<ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    </div>
  );

  const FieldLabel = () => (
    <div>
      <Label className="text-lg font-medium" style={titleStyle}>
        {element!.title}
        {element!.required && <span className="text-destructive ml-1">*</span>}
      </Label>
      {element!.description && <p className="text-sm text-muted-foreground mt-1" style={descStyle}>{element!.description}</p>}
    </div>
  );

  if (!element) {
    return (
      <Card className="w-full max-w-lg mx-auto shadow-lg" style={cardBg}>
        <CardContent className="py-16 text-center text-muted-foreground">
          Select an element to preview
        </CardContent>
      </Card>
    );
  }

  const renderPreview = () => {
    switch (element.type) {
      case 'screen': {
        const logoVariant = (element.settings as Record<string, unknown>)?.logoVariant as string | null;
        const logoUrl = logoVariant === 'light' ? companyLogoLight : logoVariant === 'dark' ? companyLogoDark : null;
        return (
          <div className="text-center space-y-4">
            {logoUrl ? (
              <img src={logoUrl} alt="Logo" className="max-h-16 w-auto mx-auto object-contain" />
            ) : (
              <div className="mx-auto h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-2xl">👋</span>
              </div>
            )}
            <h2 className="text-2xl font-bold" style={titleStyle}>{element.title}</h2>
            {element.description && <p className="text-muted-foreground" style={descStyle}>{element.description}</p>}
            <Button className="mt-4" style={btnStyle} onClick={onContinue}>Continue<ArrowRight className="ml-2 h-4 w-4" /></Button>
          </div>
        );
      }

      case 'hang_screen': {
        const hangLogoVariant = (element.settings as Record<string, unknown>)?.logoVariant as string | null;
        const hangLogoUrl = hangLogoVariant === 'light' ? companyLogoLight : hangLogoVariant === 'dark' ? companyLogoDark : null;
        return (
          <div className="text-center space-y-4">
            {hangLogoVariant === 'hidden' ? null : hangLogoUrl ? (
              <img src={hangLogoUrl} alt="Logo" className="max-h-16 w-auto mx-auto object-contain" />
            ) : (
              <div className="mx-auto h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-2xl">📋</span>
              </div>
            )}
            <h2 className="text-2xl font-bold" style={titleStyle}>{element.title}</h2>
            {element.description && <p className="text-muted-foreground" style={descStyle}>{element.description}</p>}
            <Button className="mt-4" style={btnStyle} onClick={onContinue}>Continue<ArrowRight className="ml-2 h-4 w-4" /></Button>
          </div>
        );
      }

      case 'exit_screen':
        return (
          <div className="text-center space-y-4">
            <PartyPopper className="h-16 w-16 text-primary mx-auto" />
            <h2 className="text-2xl font-bold" style={titleStyle}>{element.title}</h2>
            {element.description && <p className="text-muted-foreground" style={descStyle}>{element.description}</p>}
            {isInteractive && (
              <Button className="mt-4" style={btnStyle} onClick={onContinue}>Submit<ArrowRight className="ml-2 h-4 w-4" /></Button>
            )}
          </div>
        );

      case 'short_text':
      case 'first_name':
      case 'last_name':
      case 'email':
      case 'business_name':
      case 'website':
      case 'linkedin_profile':
        return (
          <div className="space-y-4">
            <FieldLabel />
            <Input
              placeholder={getCustomPlaceholder(element.type)}
              className="text-lg py-6"
              value={isInteractive ? (value as string || '') : undefined}
              onChange={isInteractive ? (e) => onChange(e.target.value) : undefined}
              readOnly={!isInteractive}
            />
            <ContinueButton />
          </div>
        );

      case 'long_text':
        return (
          <div className="space-y-4">
            <FieldLabel />
            <div className="relative">
              <Textarea
                placeholder={getCustomPlaceholder(element.type)}
                className="min-h-[120px] text-lg pr-12"
                value={isInteractive ? (value as string || '') : undefined}
                onChange={isInteractive ? (e) => {
                  committedRef.current = e.target.value;
                  onChange(e.target.value);
                } : undefined}
                readOnly={!isInteractive}
              />
              {isInteractive && (
                <button
                  type="button"
                  onClick={toggleListening}
                  className={`absolute bottom-3 right-3 p-1.5 rounded-md transition-colors ${
                    isListening
                      ? 'text-destructive animate-pulse'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  title={isListening ? 'Stop dictation' : 'Dictate answer'}
                >
                  <Mic className="h-4 w-4" />
                </button>
              )}
            </div>
            <ContinueButton />
          </div>
        );

      case 'number':
        return (
          <div className="space-y-4">
            <FieldLabel />
            <Input
              type="number"
              placeholder="0"
              className="text-lg py-6"
              value={isInteractive ? (value as string || '') : undefined}
              onChange={isInteractive ? (e) => onChange(e.target.value) : undefined}
              readOnly={!isInteractive}
            />
            <ContinueButton />
          </div>
        );

      case 'multiple_choice': {
        const mcOptions = (element.settings as { options?: string[] })?.options || ['Option 1', 'Option 2', 'Option 3'];
        return (
          <div className="space-y-4">
            <FieldLabel />
            <RadioGroup
              className="space-y-2"
              value={isInteractive ? (value as string || '') : undefined}
              onValueChange={isInteractive ? (v) => onChange(v) : undefined}
            >
              {mcOptions.map((option, i) => (
                <div key={i} className="flex items-center space-x-3 p-3 rounded-lg border hover:bg-muted cursor-pointer">
                  <RadioGroupItem value={option} id={`option-${i}`} />
                  <Label htmlFor={`option-${i}`} className="cursor-pointer flex-1">{option}</Label>
                </div>
              ))}
            </RadioGroup>
            <ContinueButton />
          </div>
        );
      }

      case 'checkbox': {
        const cbOptions = (element.settings as { options?: string[] })?.options || ['Option 1', 'Option 2', 'Option 3'];
        const checkedValues = isInteractive ? (Array.isArray(value) ? value : []) : [];
        return (
          <div className="space-y-4">
            <FieldLabel />
            <div className="space-y-2">
              {cbOptions.map((option, i) => (
                <div key={i} className="flex items-center space-x-3 p-3 rounded-lg border hover:bg-muted cursor-pointer">
                  <Checkbox
                    id={`cb-${i}`}
                    checked={checkedValues.includes(option)}
                    onCheckedChange={isInteractive ? (checked) => {
                      const newVal = checked
                        ? [...checkedValues, option]
                        : checkedValues.filter((v) => v !== option);
                      onChange(newVal);
                    } : undefined}
                  />
                  <Label htmlFor={`cb-${i}`} className="cursor-pointer flex-1">{option}</Label>
                </div>
              ))}
            </div>
            <ContinueButton />
          </div>
        );
      }

      case 'dropdown': {
        const ddOptions = (element.settings as { options?: string[] })?.options || ['Option 1', 'Option 2', 'Option 3'];
        return (
          <div className="space-y-4">
            <FieldLabel />
            <Select
              value={isInteractive ? (value as string || '') : undefined}
              onValueChange={isInteractive ? (v) => onChange(v) : undefined}
            >
              <SelectTrigger className="text-lg py-6"><SelectValue placeholder="Select an option" /></SelectTrigger>
              <SelectContent>
                {ddOptions.map((option, i) => <SelectItem key={i} value={option}>{option}</SelectItem>)}
              </SelectContent>
            </Select>
            <ContinueButton />
          </div>
        );
      }

      case 'logo_upload': {
        const lPreview = logoFiles?.light ? URL.createObjectURL(logoFiles.light) : null;
        const dPreview = logoFiles?.dark ? URL.createObjectURL(logoFiles.dark) : null;
        return (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-bold" style={titleStyle}>{element.title}</h2>
              {element.description && <p className="text-muted-foreground" style={descStyle}>{element.description}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              {/* Light Logo */}
              <div className="space-y-2">
                <Label className="text-sm text-muted-foreground">Light Logo</Label>
                <div
                  className="h-28 rounded-lg border-2 border-dashed border-muted-foreground/25 bg-background flex items-center justify-center overflow-hidden cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => isInteractive && lightLogoRef.current?.click()}
                >
                  {lPreview ? (
                    <img src={lPreview} alt="Light logo" className="h-full w-full object-contain p-2" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-muted-foreground">
                      <Upload className="h-5 w-5" />
                      <span className="text-xs">Upload</span>
                    </div>
                  )}
                </div>
                {isInteractive && lPreview && (
                  <Button variant="ghost" size="sm" className="w-full h-7 text-xs" onClick={() => onFileSelect?.(element.id, 'light', null)}>
                    <X className="h-3 w-3 mr-1" />Remove
                  </Button>
                )}
                <Input ref={lightLogoRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onFileSelect?.(element.id, 'light', f);
                }} />
              </div>
              {/* Dark Logo */}
              <div className="space-y-2">
                <Label className="text-sm text-muted-foreground">Dark Logo</Label>
                <div
                  className="h-28 rounded-lg border-2 border-dashed border-muted-foreground/25 bg-muted flex items-center justify-center overflow-hidden cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => isInteractive && darkLogoRef.current?.click()}
                >
                  {dPreview ? (
                    <img src={dPreview} alt="Dark logo" className="h-full w-full object-contain p-2" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-muted-foreground">
                      <Upload className="h-5 w-5" />
                      <span className="text-xs">Upload</span>
                    </div>
                  )}
                </div>
                {isInteractive && dPreview && (
                  <Button variant="ghost" size="sm" className="w-full h-7 text-xs" onClick={() => onFileSelect?.(element.id, 'dark', null)}>
                    <X className="h-3 w-3 mr-1" />Remove
                  </Button>
                )}
                <Input ref={darkLogoRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onFileSelect?.(element.id, 'dark', f);
                }} />
              </div>
            </div>
            <ContinueButton />
          </div>
        );
      }

      default:
        return <div className="text-center text-muted-foreground">Preview not available</div>;
    }
  };

  return (
    <Card className="w-full max-w-lg mx-auto shadow-lg" style={cardBg}>
      <CardContent className="p-8">{renderPreview()}</CardContent>
    </Card>
  );
}
