import { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Plus, X } from 'lucide-react';
import { FormElement } from '@/hooks/useForms';
import { Separator } from '@/components/ui/separator';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

interface FormElementEditorProps {
  element: FormElement;
  onUpdate: (updates: Partial<Pick<FormElement, 'title' | 'description' | 'required' | 'settings'>>) => void;
}

const SCREEN_TYPES = ['screen', 'hang_screen', 'exit_screen', 'logo_upload'];
const CHOICE_TYPES = ['multiple_choice', 'checkbox', 'dropdown'];

export function FormElementEditor({ element, onUpdate }: FormElementEditorProps) {
  const [title, setTitle] = useState(element.title);
  const [description, setDescription] = useState(element.description || '');
  const [placeholder, setPlaceholder] = useState(
    (element.settings as Record<string, unknown>)?.placeholder as string || ''
  );
  const [options, setOptions] = useState<string[]>(
    ((element.settings as Record<string, unknown>)?.options as string[]) || ['Option 1', 'Option 2', 'Option 3']
  );

  const isScreen = SCREEN_TYPES.includes(element.type);
  const isChoice = CHOICE_TYPES.includes(element.type);
  const showPlaceholder = !isScreen && !isChoice;

  // Reset local state when element changes
  useEffect(() => {
    setTitle(element.title);
    setDescription(element.description || '');
    setPlaceholder((element.settings as Record<string, unknown>)?.placeholder as string || '');
    setOptions(
      ((element.settings as Record<string, unknown>)?.options as string[]) || ['Option 1', 'Option 2', 'Option 3']
    );
  }, [element.id]);

  const handleTitleBlur = () => {
    if (title !== element.title) onUpdate({ title });
  };

  const handleDescriptionBlur = () => {
    const newDesc = description || null;
    if (newDesc !== element.description) onUpdate({ description: newDesc } as never);
  };

  const handlePlaceholderBlur = () => {
    const currentPlaceholder = (element.settings as Record<string, unknown>)?.placeholder as string || '';
    if (placeholder !== currentPlaceholder) {
      onUpdate({ settings: { ...((element.settings as Record<string, unknown>) || {}), placeholder } });
    }
  };

  const handleRequiredChange = (checked: boolean) => {
    onUpdate({ required: checked });
  };

  const handleOptionChange = (index: number, value: string) => {
    const newOptions = [...options];
    newOptions[index] = value;
    setOptions(newOptions);
  };

  const handleOptionBlur = () => {
    onUpdate({ settings: { ...((element.settings as Record<string, unknown>) || {}), options } });
  };

  const addOption = () => {
    const newOptions = [...options, `Option ${options.length + 1}`];
    setOptions(newOptions);
    onUpdate({ settings: { ...((element.settings as Record<string, unknown>) || {}), options: newOptions } });
  };

  const removeOption = (index: number) => {
    if (options.length <= 1) return;
    const newOptions = options.filter((_, i) => i !== index);
    setOptions(newOptions);
    onUpdate({ settings: { ...((element.settings as Record<string, unknown>) || {}), options: newOptions } });
  };

  return (
    <div className="border-t">
      <div className="p-3">
        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Edit Field
        </h4>

        <div className="space-y-3">
          {/* Title / Label */}
          <div className="space-y-1">
            <Label className="text-xs">{isScreen ? 'Title' : 'Label'}</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={handleTitleBlur}
              className="h-8 text-sm"
            />
          </div>

          {/* Description / Help Text */}
          <div className="space-y-1">
            <Label className="text-xs">{isScreen ? 'Description' : 'Help Text'}</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={handleDescriptionBlur}
              placeholder={isScreen ? 'Add a description...' : 'Add help text...'}
              className="h-8 text-sm"
            />
          </div>

          {/* Placeholder */}
          {showPlaceholder && (
            <div className="space-y-1">
              <Label className="text-xs">Placeholder</Label>
              <Input
                value={placeholder}
                onChange={(e) => setPlaceholder(e.target.value)}
                onBlur={handlePlaceholderBlur}
                placeholder="Placeholder text..."
                className="h-8 text-sm"
              />
            </div>
          )}

          {/* Required toggle */}
          {!isScreen && (
            <div className="flex items-center justify-between">
              <Label className="text-xs">Required</Label>
              <Switch
                checked={element.required}
                onCheckedChange={handleRequiredChange}
              />
            </div>
          )}

          {/* Logo variant for screen types */}
          {(element.type === 'screen' || element.type === 'hang_screen') && (
            <>
              <Separator />
              <div className="space-y-1.5">
                <Label className="text-xs">Logo</Label>
                <RadioGroup
                  value={(element.settings as Record<string, unknown>)?.logoVariant as string || 'none'}
                  onValueChange={(val) => {
                    const logoVariant = val === 'none' ? null : val;
                    onUpdate({ settings: { ...((element.settings as Record<string, unknown>) || {}), logoVariant } });
                  }}
                  className="space-y-1"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="none" id="logo-none" />
                    <Label htmlFor="logo-none" className="text-xs cursor-pointer">None (emoji)</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="light" id="logo-light" />
                    <Label htmlFor="logo-light" className="text-xs cursor-pointer">Light Logo</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="dark" id="logo-dark" />
                    <Label htmlFor="logo-dark" className="text-xs cursor-pointer">Dark Logo</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="hidden" id="logo-hidden" />
                    <Label htmlFor="logo-hidden" className="text-xs cursor-pointer">Hidden</Label>
                  </div>
                </RadioGroup>
              </div>
            </>
          )}

          {/* Options for choice types */}
          {isChoice && (
            <>
              <Separator />
              <div className="space-y-1">
                <Label className="text-xs">Options</Label>
                <div className="space-y-1.5">
                  {options.map((option, i) => (
                    <div key={i} className="flex items-center gap-1">
                      <Input
                        value={option}
                        onChange={(e) => handleOptionChange(i, e.target.value)}
                        onBlur={handleOptionBlur}
                        className="h-7 text-xs flex-1"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        onClick={() => removeOption(i)}
                        disabled={options.length <= 1}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full h-7 text-xs mt-1"
                  onClick={addOption}
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Add Option
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
