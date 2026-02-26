import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

export interface FieldMeta {
  key: string;
  type: string;
}

interface RedesignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (userRequest: string) => void;
  isLoading?: boolean;
  defaultValue?: string;
  availableFields?: FieldMeta[];
  initialSelectedFields?: Set<string>;
  onFieldSelectionsChange?: (fields: Set<string>) => void;
  isAutomagicOff?: boolean;
  onToggleAutomagicOff?: () => void;
}

export function RedesignDialog({
  open,
  onOpenChange,
  onSubmit,
  isLoading = false,
  defaultValue = '',
  availableFields = [],
  initialSelectedFields,
  onFieldSelectionsChange,
  isAutomagicOff = false,
  onToggleAutomagicOff,
}: RedesignDialogProps) {
  const [userRequest, setUserRequest] = React.useState(defaultValue);
  const [selectedFields, setSelectedFields] = React.useState<Set<string>>(
    () => initialSelectedFields ?? new Set(availableFields.map((f) => f.key))
  );

  // Sync when defaultValue changes
  React.useEffect(() => {
    setUserRequest(defaultValue);
  }, [defaultValue]);

  // Sync selected fields when availableFields changes, preserving saved selections
  React.useEffect(() => {
    setSelectedFields((prev) => {
      const allKeys = new Set(availableFields.map((f) => f.key));
      const next = new Set<string>();
      for (const key of allKeys) {
        if (prev.has(key) || !initialSelectedFields) {
          next.add(key);
        }
      }
      // Avoid unnecessary re-render if contents are identical
      if (next.size === prev.size && [...next].every(k => prev.has(k))) {
        return prev;
      }
      return next;
    });
  }, [availableFields]);

  const toggleField = (key: string) => {
    setSelectedFields((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      onFieldSelectionsChange?.(next);
      return next;
    });
  };

  const handleSubmit = () => {
    if (!userRequest.trim()) return;

    let finalPrompt = userRequest.trim();

    if (availableFields.length > 0) {
      const included = availableFields.filter((f) => selectedFields.has(f.key)).map((f) => f.key);
      const excluded = availableFields.filter((f) => !selectedFields.has(f.key)).map((f) => f.key);

      if (excluded.length > 0) {
        finalPrompt += `\n\nInclude these fields: ${included.join(', ')}. Exclude these fields: ${excluded.join(', ')}.`;
      }
    }

    onSubmit(finalPrompt);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Redesign</DialogTitle>
        </DialogHeader>

        <div className="py-4 space-y-4">
          {onToggleAutomagicOff && (
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <Checkbox
                checked={isAutomagicOff}
                onCheckedChange={() => {
                  onToggleAutomagicOff();
                  if (!isAutomagicOff) {
                    onOpenChange(false);
                  }
                }}
                className="h-4 w-4"
              />
              <span className="text-sm text-muted-foreground">Turn AutoMagic off for this section</span>
            </label>
          )}

          <Textarea
            placeholder="Type what you want..."
            value={userRequest}
            onChange={(e) => setUserRequest(e.target.value)}
            disabled={isLoading || isAutomagicOff}
            className="min-h-[200px] resize-none"
          />

          {availableFields.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Available Fields</p>
              <div className="flex flex-wrap gap-2">
                {availableFields.map((field) => {
                  const checked = selectedFields.has(field.key);
                  return (
                    <label
                      key={field.key}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm cursor-pointer transition-colors select-none',
                        checked
                          ? 'border-primary/40 bg-primary/10 text-foreground'
                          : 'border-border bg-muted/40 text-muted-foreground opacity-60'
                      )}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleField(field.key)}
                        className="h-3.5 w-3.5"
                      />
                      <span className="font-medium">{field.key}</span>
                      <span className="text-[10px] text-muted-foreground">{field.type}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isLoading || !userRequest.trim() || isAutomagicOff}
          >
            Redesign
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
