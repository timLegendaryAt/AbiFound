import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { WorkloadTaskGroup } from '@/hooks/useWorkloadTaskGroups';

export interface PriorityLabels {
  none: string;
  low: string;
  medium: string;
  high: string;
  urgent: string;
}

const DEFAULT_LABELS: PriorityLabels = {
  none: 'None',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

const PRIORITY_COLORS: Record<keyof PriorityLabels, string> = {
  none: 'bg-muted',
  low: 'bg-muted-foreground',
  medium: 'bg-yellow-500',
  high: 'bg-orange-500',
  urgent: 'bg-destructive',
};

interface TaskGroupSettingsDialogProps {
  group: WorkloadTaskGroup | null;
  projectPriorityLabels?: PriorityLabels | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (groupId: string, name: string, priorityLabels: PriorityLabels) => void;
}

export function TaskGroupSettingsDialog({
  group,
  projectPriorityLabels,
  open,
  onOpenChange,
  onSave,
}: TaskGroupSettingsDialogProps) {
  const [name, setName] = useState('');
  const [labels, setLabels] = useState<PriorityLabels>(DEFAULT_LABELS);

  // Use project labels as the reset target, falling back to hardcoded defaults
  const resetLabels = projectPriorityLabels || DEFAULT_LABELS;

  useEffect(() => {
    if (group) {
      setName(group.name);
      const groupLabels = (group as any).priority_labels as PriorityLabels | null;
      setLabels(groupLabels || resetLabels);
    }
  }, [group, resetLabels]);

  const handleSave = () => {
    if (group && name.trim()) {
      onSave(group.id, name.trim(), labels);
      onOpenChange(false);
    }
  };

  const handleReset = () => {
    setLabels(resetLabels);
  };

  if (!group) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Group Settings</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* Group Name */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Group Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter group name..."
              className="h-8"
            />
          </div>

          {/* Priority Labels */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium text-muted-foreground">Priority Labels</Label>
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={handleReset}>
                Reset
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Customize the priority level names for this group.
            </p>
            {(Object.keys(PRIORITY_COLORS) as Array<keyof PriorityLabels>).map((key) => (
              <div key={key} className="flex items-center gap-3">
                <span
                  className={`h-3 w-3 rounded-full shrink-0 ${PRIORITY_COLORS[key]}`}
                />
                <Label className="w-16 text-sm capitalize shrink-0">{key}:</Label>
                <Input
                  value={labels[key]}
                  onChange={(e) =>
                    setLabels((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  placeholder={DEFAULT_LABELS[key]}
                  className="flex-1 h-8"
                />
              </div>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button size="sm" onClick={handleSave} disabled={!name.trim()}>
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
