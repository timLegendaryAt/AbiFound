import { useState, useRef, useCallback, useEffect } from 'react';
import { Bold, Italic, List, Link, Heading2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useMentionSuggestions, MentionSuggestion } from '@/components/mentions/useMentionSuggestions';
import { cn } from '@/lib/utils';

interface TaskNotesTextareaProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  className?: string;
}

export function TaskNotesTextarea({
  value,
  onChange,
  onBlur,
  placeholder = 'Add details or notes...',
  className,
}: TaskNotesTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartPos, setMentionStartPos] = useState<number>(0);
  const [showMentions, setShowMentions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const popoverRef = useRef<HTMLDivElement>(null);

  const { suggestions } = useMentionSuggestions(mentionQuery || '');

  // Detect // trigger in textarea
  const handleInput = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    onChange(newValue);

    const cursorPos = e.target.selectionStart;
    const textBeforeCursor = newValue.slice(0, cursorPos);

    // Check for // trigger: find last occurrence of //
    const lastDoubleSlash = textBeforeCursor.lastIndexOf('//');
    if (lastDoubleSlash !== -1) {
      const textAfterTrigger = textBeforeCursor.slice(lastDoubleSlash + 2);
      // Only show if no spaces in the query (single word tag search)
      if (!textAfterTrigger.includes(' ') && !textAfterTrigger.includes('\n')) {
        setMentionQuery(textAfterTrigger);
        setMentionStartPos(lastDoubleSlash);
        setShowMentions(true);
        setSelectedIndex(0);
        return;
      }
    }
    setShowMentions(false);
    setMentionQuery(null);
  }, [onChange]);

  // Insert a mention tag into the textarea value
  const insertMention = useCallback((suggestion: MentionSuggestion) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const before = value.slice(0, mentionStartPos);
    const after = value.slice(textarea.selectionStart);
    const newValue = before + '//' + suggestion.tag + ' ' + after;

    onChange(newValue);
    setShowMentions(false);
    setMentionQuery(null);

    // Restore cursor position after React re-renders
    const newCursorPos = mentionStartPos + 2 + suggestion.tag.length + 1;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(newCursorPos, newCursorPos);
    });
  }, [value, mentionStartPos, onChange]);

  // Keyboard navigation in mention popover
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!showMentions || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(i => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(i => (i - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      insertMention(suggestions[selectedIndex]);
    } else if (e.key === 'Escape') {
      setShowMentions(false);
    }
  }, [showMentions, suggestions, selectedIndex, insertMention]);

  // Close popover on outside click
  useEffect(() => {
    if (!showMentions) return;
    const handler = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node) &&
          textareaRef.current && !textareaRef.current.contains(e.target as Node)) {
        setShowMentions(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showMentions]);

  // Markdown formatting helpers
  const insertFormatting = (prefix: string, suffix: string = '', placeholderText?: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = value.slice(start, end) || placeholderText || '';
    const newValue = value.slice(0, start) + prefix + selectedText + suffix + value.slice(end);
    onChange(newValue);

    const newCursor = start + prefix.length + selectedText.length + suffix.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(newCursor, newCursor);
    });
  };

  const formatButtons = [
    { icon: Bold, label: 'Bold', action: () => insertFormatting('**', '**', 'bold text') },
    { icon: Italic, label: 'Italic', action: () => insertFormatting('*', '*', 'italic text') },
    { icon: Heading2, label: 'Heading', action: () => insertFormatting('\n## ', '\n', 'heading') },
    { icon: List, label: 'Bullet', action: () => insertFormatting('\n• ', '') },
    { icon: Link, label: 'Link', action: () => insertFormatting('[', '](url)', 'link text') },
  ];

  return (
    <div className={cn('space-y-1 relative', className)}>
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
        <span className="ml-2 text-[10px] text-muted-foreground">Markdown supported · Type // to mention</span>
      </div>

      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleInput}
        onBlur={onBlur}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="flex min-h-[200px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-y"
        rows={8}
      />

      {/* Mention suggestion popover */}
      {showMentions && suggestions.length > 0 && (
        <div
          ref={popoverRef}
          className="absolute z-50 w-64 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
          style={{ bottom: '100%', left: 0, marginBottom: 4 }}
        >
          <div className="text-[10px] text-muted-foreground px-2 py-1 font-medium">
            People
          </div>
          {suggestions.slice(0, 8).map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={cn(
                'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm cursor-pointer transition-colors',
                i === selectedIndex ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/50'
              )}
              onMouseDown={(e) => {
                e.preventDefault(); // prevent textarea blur
                insertMention(s);
              }}
              onMouseEnter={() => setSelectedIndex(i)}
            >
              <Avatar className="h-5 w-5">
                <AvatarImage src={s.avatarUrl || undefined} />
                <AvatarFallback className="text-[9px]">
                  {s.name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col items-start">
                <span className="text-sm font-medium">{s.name}</span>
                <span className="text-[10px] text-muted-foreground">//{s.tag} · {s.subtitle}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
