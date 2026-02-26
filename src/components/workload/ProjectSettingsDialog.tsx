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
import { Badge } from '@/components/ui/badge';
import { X } from 'lucide-react';
import { WorkloadProject, ViewMode } from '@/hooks/useWorkloadProjects';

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

const VIEW_MODE_OPTIONS: { value: ViewMode; label: string }[] = [
  { value: 'full', label: 'Full' },
  { value: 'half', label: 'Half' },
  { value: 'third', label: 'Third' },
];

interface ProjectSettingsDialogProps {
  project: WorkloadProject | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (settings: {
    priority_labels: PriorityLabels;
    common_tags: string[];
    view_mode: ViewMode;
  }) => void;
}

export function ProjectSettingsDialog({
  project,
  open,
  onOpenChange,
  onSave,
}: ProjectSettingsDialogProps) {
  const [labels, setLabels] = useState<PriorityLabels>(DEFAULT_LABELS);
  const [commonTags, setCommonTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('full');

  useEffect(() => {
    if (project) {
      setLabels(project.priority_labels || DEFAULT_LABELS);
      setCommonTags(project.common_tags || []);
      setViewMode(project.view_mode || 'full');
    }
  }, [project]);

  const handleSave = () => {
    if (project) {
      onSave({
        priority_labels: labels,
        common_tags: commonTags,
        view_mode: viewMode,
      });
      onOpenChange(false);
    }
  };

  const handleReset = () => {
    setLabels(DEFAULT_LABELS);
  };

  const addTag = () => {
    const trimmed = tagInput.trim().toLowerCase();
    if (trimmed && !commonTags.includes(trimmed)) {
      setCommonTags([...commonTags, trimmed]);
    }
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    setCommonTags(commonTags.filter(t => t !== tag));
  };

  if (!project) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>Project Settings</DialogTitle>
        </DialogHeader>
        <div className="space-y-6 py-4">
          {/* View Mode Section */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Task Groups Per Row</Label>
            <p className="text-xs text-muted-foreground mb-2">
              Choose how many task group cards display per row.
            </p>
            <div className="flex gap-2">
              {VIEW_MODE_OPTIONS.map((option) => (
                <Button
                  key={option.value}
                  variant={viewMode === option.value ? 'default' : 'outline'}
                  size="sm"
                  className="flex-1"
                  onClick={() => setViewMode(option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Common Tags Section */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Common Tags</Label>
            <p className="text-xs text-muted-foreground mb-2">
              Add frequently used tags for quick selection.
            </p>
            <div className="flex gap-2">
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="Add a tag..."
                className="flex-1 h-8"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
              />
              <Button size="sm" onClick={addTag} disabled={!tagInput.trim()}>
                Add
              </Button>
            </div>
            {commonTags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {commonTags.map(tag => (
                  <Badge key={tag} variant="secondary" className="text-xs gap-1">
                    {tag}
                    <X
                      className="h-2.5 w-2.5 cursor-pointer hover:text-destructive"
                      onClick={() => removeTag(tag)}
                    />
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Priority Labels Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">Priority Labels</Label>
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={handleReset}>
                Reset
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mb-2">
              Customize the priority level names for this project.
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
          <Button size="sm" onClick={handleSave}>
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
