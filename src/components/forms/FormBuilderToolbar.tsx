import { Button } from '@/components/ui/button';
import { ArrowLeft, Eye, Share2, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Form } from '@/hooks/useForms';
import { FormDesignPopover, FormDesignSettings } from './FormDesignPopover';

interface FormBuilderToolbarProps {
  form: Form;
  isSaving?: boolean;
  onSave?: () => void;
  designSettings: FormDesignSettings;
  onDesignUpdate: (settings: FormDesignSettings) => void;
}

export function FormBuilderToolbar({ form, isSaving, onSave, designSettings, onDesignUpdate }: FormBuilderToolbarProps) {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-between px-4 py-3 border-b bg-background">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/admin/forms')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h2 className="font-semibold">{form.name}</h2>
          {form.description && (
            <p className="text-xs text-muted-foreground">{form.description}</p>
          )}
        </div>
      </div>
      
      <div className="flex items-center gap-2">
        <FormDesignPopover settings={designSettings} onUpdate={onDesignUpdate} />
        <Button variant="ghost" size="icon" onClick={() => window.open(`/forms/${form.id}/preview`, '_blank')}>
          <Eye className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" disabled>
          <Share2 className="h-4 w-4" />
        </Button>
        {onSave && (
          <Button size="sm" onClick={onSave} disabled={isSaving}>
            <Save className="mr-2 h-4 w-4" />
            {isSaving ? 'Saving...' : 'Save'}
          </Button>
        )}
      </div>
    </div>
  );
}
