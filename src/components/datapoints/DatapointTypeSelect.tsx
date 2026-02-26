import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Type, Hash, DollarSign, Calendar, List, ToggleLeft } from 'lucide-react';
import { DatapointType } from '@/hooks/useDatapoints';

interface DatapointTypeSelectProps {
  value: DatapointType;
  onValueChange: (value: DatapointType) => void;
  disabled?: boolean;
}

const typeOptions: { value: DatapointType; label: string; icon: React.ElementType }[] = [
  { value: 'text', label: 'Text', icon: Type },
  { value: 'number', label: 'Number', icon: Hash },
  { value: 'currency', label: 'Currency', icon: DollarSign },
  { value: 'date', label: 'Date', icon: Calendar },
  { value: 'select', label: 'Select', icon: List },
  { value: 'boolean', label: 'Boolean', icon: ToggleLeft },
];

export function DatapointTypeSelect({ value, onValueChange, disabled }: DatapointTypeSelectProps) {
  const selectedOption = typeOptions.find(opt => opt.value === value);
  const Icon = selectedOption?.icon || Type;

  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger className="w-[130px] h-8 text-xs">
        <div className="flex items-center gap-2">
          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
          <SelectValue />
        </div>
      </SelectTrigger>
      <SelectContent className="bg-popover z-50">
        {typeOptions.map(option => (
          <SelectItem key={option.value} value={option.value}>
            <div className="flex items-center gap-2">
              <option.icon className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{option.label}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
