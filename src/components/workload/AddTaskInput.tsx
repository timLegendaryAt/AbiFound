import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AddTaskInputProps {
  onAdd: () => void;
}

export function AddTaskInput({ onAdd }: AddTaskInputProps) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="w-full justify-start text-muted-foreground hover:text-foreground"
      onClick={onAdd}
    >
      <Plus className="h-4 w-4 mr-2" />
      Add task
    </Button>
  );
}
