import { useRef } from 'react';
import { Bold, Italic, List, Link, Heading2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { MentionInput } from '@/components/mentions/MentionInput';
import { cn } from '@/lib/utils';

interface TaskDetailsEditorProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  className?: string;
}

export function TaskDetailsEditor({
  value,
  onChange,
  onBlur,
  placeholder = 'Add details or notes...',
  className,
}: TaskDetailsEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);

  const insertFormatting = (prefix: string, suffix: string = '', placeholderText?: string) => {
    const editor = editorRef.current;
    if (!editor) return;

    const selection = window.getSelection();
    if (!selection) return;
    
    const selectedText = selection.toString();
    const textToInsert = selectedText || placeholderText || '';
    const insertText = prefix + textToInsert + suffix;
    
    // Insert at cursor or append
    document.execCommand('insertText', false, insertText);
    
    // Focus back
    editor.focus();
  };

  const insertBullet = () => {
    const editor = editorRef.current;
    if (!editor) return;

    // Insert bullet at cursor
    document.execCommand('insertText', false, '\n• ');
    editor.focus();
  };

  const insertLink = () => {
    const editor = editorRef.current;
    if (!editor) return;

    const selection = window.getSelection();
    const selectedText = selection?.toString() || '';
    
    if (selectedText) {
      // Wrap selected text as link text
      document.execCommand('insertText', false, `[${selectedText}](url)`);
    } else {
      // Insert placeholder link
      document.execCommand('insertText', false, '[link text](url)');
    }
    editor.focus();
  };

  const formatButtons = [
    { icon: Bold, label: 'Bold', action: () => insertFormatting('**', '**', 'bold text') },
    { icon: Italic, label: 'Italic', action: () => insertFormatting('*', '*', 'italic text') },
    { icon: Heading2, label: 'Heading', action: () => insertFormatting('\n## ', '\n', 'heading') },
    { icon: List, label: 'Bullet', action: insertBullet },
    { icon: Link, label: 'Link', action: insertLink },
  ];

  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex items-center gap-0.5 pb-1">
        {formatButtons.map(({ icon: Icon, label, action }) => (
          <Tooltip key={label}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                onClick={action}
              >
                <Icon className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">
              {label}
            </TooltipContent>
          </Tooltip>
        ))}
        <span className="ml-2 text-[10px] text-muted-foreground">Markdown supported</span>
      </div>
      <MentionInput
        ref={editorRef}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        className="min-h-[140px] text-sm"
        rows={6}
      />
    </div>
  );
}
