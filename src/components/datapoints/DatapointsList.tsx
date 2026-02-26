import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Plus, Loader2 } from 'lucide-react';
import { useDatapointTree } from '@/hooks/useDatapoints';
import { DatapointSection } from './DatapointSection';
import { AddDatapointInput } from './AddDatapointInput';

export function DatapointsList() {
  const { data: sections, flatData, isLoading, error } = useDatapointTree();
  const [isAddingSection, setIsAddingSection] = useState(false);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-destructive">Failed to load datapoints</p>
        <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
      </div>
    );
  }

  const sectionCount = sections?.filter(s => s.level === 0).length || 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {sectionCount} {sectionCount === 1 ? 'section' : 'sections'}
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsAddingSection(true)}
          disabled={isAddingSection}
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Section
        </Button>
      </div>

      {isAddingSection && (
        <AddDatapointInput
          parentId={null}
          level={0}
          onCancel={() => setIsAddingSection(false)}
          siblingCount={sectionCount}
        />
      )}

      <div className="space-y-3">
        {sections?.map(section => (
          <DatapointSection key={section.id} section={section} />
        ))}

        {sections?.length === 0 && !isAddingSection && (
          <div className="text-center py-12 border-2 border-dashed rounded-lg">
            <p className="text-muted-foreground">No sections yet</p>
            <Button
              variant="ghost"
              size="sm"
              className="mt-2"
              onClick={() => setIsAddingSection(true)}
            >
              <Plus className="h-4 w-4 mr-2" />
              Create your first section
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
