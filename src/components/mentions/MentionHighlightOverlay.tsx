import { cn } from '@/lib/utils';

interface MentionHighlightOverlayProps {
  text: string;
  className?: string;
}

/**
 * Renders text with highlighted mentions (//tag format) as bordered chip elements
 * This is a read-only overlay that syncs with the textarea
 */
export function MentionHighlightOverlay({ text, className }: MentionHighlightOverlayProps) {
  const renderHighlightedText = () => {
    if (!text) {
      return null;
    }

    // Split on mention pattern, keeping the captured groups
    const parts = text.split(/(\/\/[a-z0-9_-]+)/gi);
    
    return parts.map((part, i) => {
      // Check if this part is a mention
      if (/^\/\/[a-z0-9_-]+$/i.test(part)) {
        return (
          <span
            key={i}
            className="inline-flex items-center bg-primary/10 text-primary border border-primary/30 rounded px-1"
          >
            {part}
          </span>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  return (
    <div
      className={cn(
        'pointer-events-none whitespace-pre-wrap break-words',
        // Match textarea typography exactly for cursor alignment
        'font-sans text-sm leading-normal',
        className
      )}
      style={{ wordBreak: 'break-word' }}
    >
      {renderHighlightedText()}
    </div>
  );
}
