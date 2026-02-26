import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useCreateDatapoint } from '@/hooks/useDatapoints';
import { Check, X } from 'lucide-react';

interface AddDatapointInputProps {
  parentId: string | null;
  level: number;
  onCancel: () => void;
  siblingCount: number;
}

export function AddDatapointInput({ parentId, level, onCancel, siblingCount }: AddDatapointInputProps) {
  const [name, setName] = useState('');
  
  const createDatapoint = useCreateDatapoint();

  const handleSubmit = () => {
    if (!name.trim()) return;
    
    createDatapoint.mutate({
      parent_id: parentId,
      name: name.trim(),
      level,
      sort_order: siblingCount
    }, {
      onSuccess: () => {
        setName('');
        onCancel();
      }
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit();
    } else if (e.key === 'Escape') {
      onCancel();
    }
  };

  return (
    <div className="flex items-center gap-2 py-2 px-2 bg-muted/50 rounded-md">
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={level === 0 ? 'Section name...' : 'Item name...'}
        className="h-8 text-sm flex-1"
        autoFocus
      />
      
      <Button
        size="icon" 
        variant="ghost" 
        className="h-8 w-8"
        onClick={handleSubmit}
        disabled={!name.trim() || createDatapoint.isPending}
      >
        <Check className="h-4 w-4" />
      </Button>
      <Button 
        size="icon" 
        variant="ghost" 
        className="h-8 w-8"
        onClick={onCancel}
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
