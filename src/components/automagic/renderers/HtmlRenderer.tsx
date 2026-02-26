import DOMPurify from 'dompurify';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

// Neutral scale mappings (existing)
const CLASS_REPLACEMENTS: [RegExp, string][] = [
  // --- Neutrals ---
  [/\btext-(gray|slate|zinc|neutral)-[7-9]00\b/g, 'text-foreground'],
  [/\btext-(gray|slate|zinc|neutral)-[4-6]00\b/g, 'text-muted-foreground'],
  [/\btext-(gray|slate|zinc|neutral)-[1-3]00\b/g, 'text-muted-foreground/60'],
  [/\btext-black\b/g, 'text-foreground'],
  [/\btext-white\b/g, 'text-foreground'],
  [/\bbg-white\b/g, 'bg-card'],
  [/\bbg-(gray|slate|zinc|neutral)-(50|100)\b/g, 'bg-muted'],
  [/\bbg-(gray|slate|zinc|neutral)-[2-3]00\b/g, 'bg-muted/70'],
  [/\bbg-(gray|slate|zinc|neutral)-[4-6]00\b/g, 'bg-muted'],
  [/\bbg-(gray|slate|zinc|neutral)-[7-8]00\b/g, 'bg-card'],
  [/\bbg-(gray|slate|zinc|neutral)-900\b/g, 'bg-card'],
  [/\bborder-(gray|slate|zinc|neutral)-[0-9]+\b/g, 'border-border'],
  [/\bdivide-(gray|slate|zinc|neutral)-[0-9]+\b/g, 'divide-border'],
  [/\bbg-black\b/g, 'bg-foreground'],
  [/\bshadow-sm\b/g, 'shadow-sm dark:shadow-none'],
  [/\bshadow-md\b/g, 'shadow-md dark:shadow-none'],
  [/\bshadow-lg\b/g, 'shadow-lg dark:shadow-none'],
  [/\bbg-black\/\d+\b/g, 'bg-foreground/10'],

  // --- Typography normalization (clamp oversized text classes) ---
  [/\btext-[3-6]xl\b/g, 'text-lg font-semibold'],
  [/\btext-2xl\b/g, 'text-base font-medium'],
  [/\btext-xl\b/g, 'text-base font-medium'],
  [/\bfont-extrabold\b/g, 'font-semibold'],
  [/\bfont-black\b/g, 'font-semibold'],

  // --- Blue / Indigo / Violet / Purple → Primary ---
  [/\btext-(blue|indigo|violet|purple)-[6-9]00\b/g, 'text-primary'],
  [/\btext-(blue|indigo|violet|purple)-[4-5]00\b/g, 'text-primary/80'],
  [/\bbg-(blue|indigo|violet|purple)-(50|100)\b/g, 'bg-primary/10'],
  [/\bbg-(blue|indigo|violet|purple)-[2-3]00\b/g, 'bg-primary/20'],
  [/\bborder-(blue|indigo|violet|purple)-[0-9]+\b/g, 'border-primary/30'],
  [/\bring-(blue|indigo|violet|purple)-[0-9]+\b/g, 'ring-primary/30'],

  // --- Green / Emerald → Semantic green ---
  [/\btext-(green|emerald)-[6-9]00\b/g, 'text-emerald-600 dark:text-emerald-400'],
  [/\btext-(green|emerald)-[4-5]00\b/g, 'text-emerald-500 dark:text-emerald-400'],
  [/\bbg-(green|emerald)-(50|100)\b/g, 'bg-emerald-500/10'],
  [/\bbg-(green|emerald)-[2-3]00\b/g, 'bg-emerald-500/15'],
  [/\bborder-(green|emerald)-[0-9]+\b/g, 'border-emerald-500/30'],

  // --- Red / Rose → Destructive ---
  [/\btext-(red|rose)-[6-9]00\b/g, 'text-destructive'],
  [/\btext-(red|rose)-[4-5]00\b/g, 'text-destructive/80'],
  [/\bbg-(red|rose)-(50|100)\b/g, 'bg-destructive/10'],
  [/\bbg-(red|rose)-[2-3]00\b/g, 'bg-destructive/15'],
  [/\bborder-(red|rose)-[0-9]+\b/g, 'border-destructive/30'],

  // --- Amber / Yellow / Orange → Warm accent ---
  [/\btext-(amber|yellow|orange)-[6-9]00\b/g, 'text-amber-600 dark:text-amber-400'],
  [/\btext-(amber|yellow|orange)-[4-5]00\b/g, 'text-amber-500 dark:text-amber-400'],
  [/\bbg-(amber|yellow|orange)-(50|100)\b/g, 'bg-amber-500/10'],
  [/\bbg-(amber|yellow|orange)-[2-3]00\b/g, 'bg-amber-500/15'],
  [/\bborder-(amber|yellow|orange)-[0-9]+\b/g, 'border-amber-500/30'],

  // --- Teal / Cyan → Cool accent ---
  [/\btext-(teal|cyan)-[6-9]00\b/g, 'text-teal-600 dark:text-teal-400'],
  [/\btext-(teal|cyan)-[4-5]00\b/g, 'text-teal-500 dark:text-teal-400'],
  [/\bbg-(teal|cyan)-(50|100)\b/g, 'bg-teal-500/10'],
  [/\bbg-(teal|cyan)-[2-3]00\b/g, 'bg-teal-500/15'],
  [/\bborder-(teal|cyan)-[0-9]+\b/g, 'border-teal-500/30'],

  // --- Pink / Fuchsia → Primary variant ---
  [/\btext-(pink|fuchsia)-[6-9]00\b/g, 'text-primary'],
  [/\btext-(pink|fuchsia)-[4-5]00\b/g, 'text-primary/80'],
  [/\bbg-(pink|fuchsia)-(50|100)\b/g, 'bg-primary/10'],
  [/\bbg-(pink|fuchsia)-[2-3]00\b/g, 'bg-primary/15'],
];

function themeifyHtml(html: string): string {
  let result = html;

  // Remove embedded <style> tags entirely (prevent hardcoded color leaks)
  result = result.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');

  for (const [pattern, replacement] of CLASS_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }

  // Strip all inline color-related styles
  result = result.replace(/\bcolor\s*:\s*[^;"']+;?/gi, '');
  result = result.replace(/\bbackground(-color)?\s*:\s*[^;"']+;?/gi, '');
  result = result.replace(/\bborder-color\s*:\s*[^;"']+;?/gi, '');
  result = result.replace(/\bfill\s*:\s*[^;"']+;?/gi, '');
  result = result.replace(/\bstroke\s*:\s*[^;"']+;?/gi, '');

  // Clean up empty style attributes left behind
  result = result.replace(/\s+style="\s*"/g, '');

  // Ensure all <a> tags open in a new window
  result = result.replace(
    /<a\b(?![^>]*\btarget\b)([^>]*href=)/gi,
    '<a target="_blank" rel="noopener noreferrer"$1'
  );

  return result;
}

interface HtmlRendererProps {
  content: string;
}

function useBrandSettings(): { color: string | null; font: string | null } {
  const [color, setColor] = useState<string | null>(null);
  const [font, setFont] = useState<string | null>(null);
  useEffect(() => {
    supabase
      .from('app_settings')
      .select('key, value')
      .in('key', ['brand_primary_color', 'brand_font_family'])
      .then(({ data }) => {
        if (data) {
          for (const row of data) {
            if (row.key === 'brand_primary_color' && row.value) setColor(row.value);
            if (row.key === 'brand_font_family' && row.value) setFont(row.value);
          }
        }
      });
  }, []);
  return { color, font };
}

export function HtmlRenderer({ content }: HtmlRendererProps) {
  const { color: brandColor, font: brandFont } = useBrandSettings();

  if (!content) {
    return <p className="text-sm text-muted-foreground italic">No content available</p>;
  }

  const sanitizedHtml = DOMPurify.sanitize(content, {
    ALLOWED_TAGS: [
      'div', 'span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'strong', 'em', 'b', 'i', 'u', 'a', 'img', 'br', 'hr',
      'blockquote', 'code', 'pre', 'section', 'article', 'header', 'footer',
      'nav', 'aside', 'figure', 'figcaption', 'details', 'summary'
    ],
    ALLOWED_ATTR: [
      'class', 'style', 'href', 'src', 'alt', 'title', 'target', 'rel',
      'aria-label', 'aria-describedby', 'role',
      'width', 'height', 'colspan', 'rowspan'
    ],
    ALLOW_DATA_ATTR: true
  });

  const themedHtml = themeifyHtml(sanitizedHtml);

  const brandStyle: React.CSSProperties = {};
  if (brandColor) (brandStyle as Record<string, string>)['--brand-primary'] = brandColor;
  if (brandFont) (brandStyle as Record<string, string>)['--brand-font'] = brandFont;

  return (
    <div 
      className="automagic-html-output prose prose-sm dark:prose-invert max-w-none"
      style={Object.keys(brandStyle).length > 0 ? brandStyle : undefined}
      dangerouslySetInnerHTML={{ __html: themedHtml }} 
    />
  );
}
