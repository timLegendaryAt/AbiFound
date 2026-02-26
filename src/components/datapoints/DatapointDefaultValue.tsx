import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { DatapointType } from '@/hooks/useDatapoints';
import { Json } from '@/integrations/supabase/types';

interface DatapointDefaultValueProps {
  dataType: DatapointType;
  value: Json;
  onChange: (value: Json) => void;
  disabled?: boolean;
}

export function DatapointDefaultValue({ dataType, value, onChange, disabled }: DatapointDefaultValueProps) {
  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
  };

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const num = parseFloat(e.target.value);
    onChange(isNaN(num) ? 0 : num);
  };

  switch (dataType) {
    case 'text':
      return (
        <Input
          type="text"
          value={(value as string) || ''}
          onChange={handleTextChange}
          placeholder="Default text"
          className="h-8 text-xs w-[150px]"
          disabled={disabled}
        />
      );

    case 'number':
      return (
        <Input
          type="number"
          value={(value as number) ?? ''}
          onChange={handleNumberChange}
          placeholder="0"
          className="h-8 text-xs w-[100px]"
          disabled={disabled}
        />
      );

    case 'currency':
      return (
        <div className="flex items-center gap-1">
          <span className="text-muted-foreground text-xs">$</span>
          <Input
            type="number"
            value={(value as number) ?? ''}
            onChange={handleNumberChange}
            placeholder="0.00"
            step="0.01"
            className="h-8 text-xs w-[100px]"
            disabled={disabled}
          />
        </div>
      );

    case 'date':
      return (
        <Input
          type="date"
          value={(value as string) || ''}
          onChange={handleTextChange}
          className="h-8 text-xs w-[150px]"
          disabled={disabled}
        />
      );

    case 'select':
      return (
        <Input
          type="text"
          value={(value as string) || ''}
          onChange={handleTextChange}
          placeholder="Default option"
          className="h-8 text-xs w-[150px]"
          disabled={disabled}
        />
      );

    case 'boolean':
      return (
        <Switch
          checked={Boolean(value)}
          onCheckedChange={onChange}
          disabled={disabled}
        />
      );

    default:
      return null;
  }
}
