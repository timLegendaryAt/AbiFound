import DOMPurify from 'dompurify';

interface MessageContentProps {
  content: string;
  className?: string;
}

const HTML_TAG_REGEX = /<\/?[a-z][\s\S]*?>/i;

export function MessageContent({ content, className = '' }: MessageContentProps) {
  const isHtml = HTML_TAG_REGEX.test(content);

  if (isHtml) {
    const sanitized = DOMPurify.sanitize(content, { USE_PROFILES: { html: true } });
    return (
      <div
        className={`prose prose-sm max-w-none text-sm text-inherit [&_p]:mb-1 [&_p:last-child]:mb-0 [&_ul]:mb-1 [&_ol]:mb-1 [&_li]:mb-0 [&_h1]:text-lg [&_h1]:font-bold [&_h1]:mb-1 [&_h2]:text-base [&_h2]:font-bold [&_h2]:mb-1 [&_a]:text-primary [&_a]:underline [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_pre]:bg-muted [&_pre]:p-2 [&_pre]:rounded [&_pre]:text-xs [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-muted-foreground ${className}`}
        dangerouslySetInnerHTML={{ __html: sanitized }}
      />
    );
  }

  return <p className={`text-sm whitespace-pre-wrap ${className}`}>{content}</p>;
}
