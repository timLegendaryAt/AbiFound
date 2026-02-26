import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { ELEMENT_TYPES, ElementTypeConfig } from './formTypes';
import { FormElementType } from '@/hooks/useForms';

interface AddElementPopoverProps {
  onAdd: (type: FormElementType) => void;
}

export function AddElementPopover({ onAdd }: AddElementPopoverProps) {
  const layoutElements = ELEMENT_TYPES.filter(e => e.category === 'layout');
  const questionElements = ELEMENT_TYPES.filter(e => e.category === 'questions');

  const ElementButton = ({ config }: { config: ElementTypeConfig }) => {
    const Icon = config.icon;
    return (
      <button
        className="flex flex-col items-center gap-1.5 p-3 rounded-lg hover:bg-muted transition-colors text-center"
        onClick={() => onAdd(config.type)}
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <span className="text-xs text-muted-foreground">{config.label}</span>
      </button>
    );
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="w-full justify-start">
          <Plus className="mr-2 h-4 w-4" />
          Add Element
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4" align="start">
        <div className="space-y-4">
          <div>
            <h4 className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
              Layout
            </h4>
            <div className="grid grid-cols-3 gap-1">
              {layoutElements.map(config => (
                <ElementButton key={config.type} config={config} />
              ))}
            </div>
          </div>
          
          <div>
            <h4 className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
              Questions
            </h4>
            <div className="grid grid-cols-3 gap-1">
              {questionElements.map(config => (
                <ElementButton key={config.type} config={config} />
              ))}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
