// Simple text/fallback renderer
import { useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TextRendererProps {
  content: string;
  maxLength?: number;
}

export function TextRenderer({ content, maxLength = 500 }: TextRendererProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!content) {
    return (
      <p className="text-sm text-muted-foreground italic">No content available</p>
    );
  }

  const isLong = content.length > maxLength;
  const displayContent = isExpanded || !isLong 
    ? content 
    : content.slice(0, maxLength) + '...';

  const isCodeBlock = content.trim().startsWith('{') || content.trim().startsWith('[');

  const handleCopy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative">
      {isCodeBlock ? (
        <div className="relative">
          <pre className="text-sm text-muted-foreground whitespace-pre-wrap font-mono bg-muted/50 p-3 rounded-md overflow-x-auto">
            {displayContent}
          </pre>
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-2 right-2 h-7 w-7"
            onClick={handleCopy}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-green-500" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
          {displayContent}
        </p>
      )}

      {isLong && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsExpanded(!isExpanded)}
          className="mt-2 h-auto p-0 text-primary hover:text-primary/80"
        >
          {isExpanded ? (
            <>
              Show less <ChevronUp className="ml-1 h-3 w-3" />
            </>
          ) : (
            <>
              Show more <ChevronDown className="ml-1 h-3 w-3" />
            </>
          )}
        </Button>
      )}
    </div>
  );
}
