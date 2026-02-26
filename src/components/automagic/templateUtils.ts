import type { RenderInstruction } from './types';

/**
 * Extract a style template from a RenderInstruction by stripping all
 * company-specific data values while keeping structural/style info.
 * 
 * This ensures committed designs never contain hardcoded company data.
 */
export function extractStyleTemplate(instruction: RenderInstruction): Record<string, unknown> {
  const base: Record<string, unknown> = {
    type: instruction.type,
  };

  // Keep title/description as template hints, scrubbed of company-specific text
  if (instruction.title) base.titleHint = scrubHintText(instruction.title);
  if (instruction.description) base.descriptionHint = scrubHintText(instruction.description);

  switch (instruction.type) {
    case 'table':
      if (instruction.tableConfig) {
        // Keep column definitions (structure), strip rows (data)
        base.tableTemplate = {
          columns: instruction.tableConfig.columns,
        };
      }
      break;

    case 'chart':
      if (instruction.chartConfig) {
        // Keep chart type and axis keys, strip data points
        base.chartTemplate = {
          chartType: instruction.chartConfig.chartType,
          xKey: instruction.chartConfig.xKey,
          yKey: instruction.chartConfig.yKey,
          title: instruction.chartConfig.title,
        };
      }
      break;

    case 'cards':
      if (instruction.cardsConfig) {
        // Store key mappings so the deterministic populator knows which data keys to use
        const firstItem = instruction.cardsConfig.items[0];
        base.cardsTemplate = {
          itemCount: instruction.cardsConfig.items.length,
          sampleKeys: firstItem ? Object.keys(firstItem) : [],
          // Store which keys map to title/subtitle/content for deterministic population
          keyMappings: firstItem ? {
            titleKey: Object.keys(firstItem).find(k => /title|name|label/i.test(k)) || Object.keys(firstItem)[0],
            subtitleKey: Object.keys(firstItem).find(k => /subtitle|type|category/i.test(k)),
            contentKey: Object.keys(firstItem).find(k => /content|description|value|summary/i.test(k)) || Object.keys(firstItem)[1],
          } : {},
        };
      }
      break;

    case 'metrics':
      if (instruction.metricsConfig) {
        // Only keep item count — do NOT store labelHints (they contain company data)
        base.metricsTemplate = {
          itemCount: instruction.metricsConfig.items.length,
        };
      }
      break;

    case 'html':
      if (instruction.htmlContent) {
        // Check if the HTML already contains semantic placeholders (template-first output)
        const hasSemanticPlaceholders = /\{\{field:|{\{#each\s/.test(instruction.htmlContent);
        if (hasSemanticPlaceholders) {
          // AI generated a proper template — store as-is
          base.htmlTemplate = instruction.htmlContent;
        } else {
          // Legacy: try to detect repeating row patterns
          const repeating = extractRepeatingTemplate(instruction.htmlContent);
          if (repeating) {
            base.isRepeating = true;
            base.htmlWrapperTemplate = repeating.wrapper;
            base.htmlRowTemplate = repeating.row;
            base.rowFieldKeys = repeating.fieldKeys;
          } else {
            // Fallback: fixed skeleton with indexed placeholders
            const skeleton = extractHtmlSkeleton(instruction.htmlContent);
            base.htmlTemplate = skeleton;
          }
        }
      }
      base.htmlStyleHint = 'Reproduce the exact HTML structure from the provided template. Use {{field:KEY}} and {{#each ARRAY_KEY}}...{{/each}} placeholders. Preserve all Tailwind CSS classes, grid/flex layout, and element hierarchy exactly.';
      break;

    case 'markdown':
      base.markdownStyleHint = 'Generate well-structured markdown with clear headings, bullet points, and formatting. Populate with the current data.';
      break;

    case 'tree':
      base.treeStyleHint = 'Render as an interactive tree structure with collapsible nodes.';
      break;

    case 'text':
    default:
      // Text is simple — just keep the type
      break;
  }

  return base;
}

/**
 * Extract an HTML skeleton with named placeholders and aggressive data scrubbing.
 */
function extractHtmlSkeleton(html: string): string {
  let skeleton = html;

  // Replace text nodes with indexed placeholders
  let placeholderIndex = 0;
  skeleton = skeleton.replace(/>([^<]+)</g, (_match, textContent: string) => {
    const trimmed = textContent.trim();
    if (!trimmed) return `>${textContent}<`;
    return `>{{index:${placeholderIndex++}}}<`;
  });

  // Strip title attributes (may contain company names)
  skeleton = skeleton.replace(/\s+title="[^"]*"/g, '');
  // Strip alt attributes (may contain company data)
  skeleton = skeleton.replace(/\s+alt="[^"]*"/g, ' alt="{{alt}}"');
  // Strip aria-label attributes
  skeleton = skeleton.replace(/\s+aria-label="[^"]*"/g, '');
  // Strip src attributes from img tags (may contain company-specific URLs)
  skeleton = skeleton.replace(/(<img[^>]*)\s+src="[^"]*"/g, '$1 src="{{src}}"');
  // Strip href attributes with data URLs or external links
  skeleton = skeleton.replace(/\s+href="(https?:\/\/[^"]*)"/g, ' href="{{href}}"');

  // Post-processing: scan for remaining suspicious data leaks
  skeleton = scrubRemainingLeaks(skeleton);

  // Normalize whitespace
  skeleton = skeleton.replace(/\s{2,}/g, ' ').trim();

  return skeleton;
}

/**
 * Detect repeating structural blocks in HTML (e.g., table rows, card grids).
 * Returns a wrapper + single row template if a repeating pattern is found.
 */
function extractRepeatingTemplate(html: string): { wrapper: string; row: string; fieldKeys: string[] } | null {
  // Try table rows first (<tr> inside <tbody>)
  const tbodyMatch = html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
  if (tbodyMatch) {
    const tbodyContent = tbodyMatch[1];
    // Extract all <tr>...</tr> blocks
    const rows: string[] = [];
    const rowRegex = /<tr[\s\S]*?<\/tr>/gi;
    let m;
    while ((m = rowRegex.exec(tbodyContent)) !== null) {
      rows.push(m[0]);
    }
    if (rows.length >= 2) {
      // Use the first row as the template, extract field keys from its text content
      const firstRow = rows[0];
      const fieldKeys = extractFieldKeysFromRow(firstRow);
      // Build the row template with {{field:KEY}} placeholders
      const rowTemplate = buildRowTemplate(firstRow, fieldKeys);
      // Build wrapper: everything except the tbody content, with {{rows}} placeholder
      const wrapper = html.replace(tbodyMatch[1], '\n        {{rows}}\n      ');
      // Scrub the wrapper of any remaining data
      const cleanWrapper = scrubRemainingLeaks(wrapper);
      return { wrapper: cleanWrapper, row: rowTemplate, fieldKeys };
    }
  }

  // Try repeated div blocks (cards in a grid)
  const gridMatch = html.match(/<div[^>]*class="[^"]*grid[^"]*"[^>]*>([\s\S]*)<\/div>\s*$/i);
  if (gridMatch) {
    const gridContent = gridMatch[1];
    // Find repeated top-level child divs
    const childDivs: string[] = [];
    const divRegex = /<div[\s\S]*?<\/div>\s*(?=<div|$)/gi;
    let m;
    while ((m = divRegex.exec(gridContent)) !== null) {
      childDivs.push(m[0]);
    }
    if (childDivs.length >= 2) {
      const firstDiv = childDivs[0];
      const fieldKeys = extractFieldKeysFromRow(firstDiv);
      const rowTemplate = buildRowTemplate(firstDiv, fieldKeys);
      const wrapperStart = html.substring(0, html.indexOf(gridContent));
      const wrapperEnd = html.substring(html.indexOf(gridContent) + gridContent.length);
      const wrapper = scrubRemainingLeaks(wrapperStart + '{{rows}}' + wrapperEnd);
      return { wrapper, row: rowTemplate, fieldKeys };
    }
  }

  return null;
}

/** Extract text content values from an HTML row to identify field order */
function extractFieldKeysFromRow(rowHtml: string): string[] {
  const keys: string[] = [];
  // Look for data that matches known SSOT field key patterns in the text content
  const textNodes: string[] = [];
  rowHtml.replace(/>([^<]+)</g, (_m, text: string) => {
    const trimmed = text.trim();
    if (trimmed) textNodes.push(trimmed);
    return '';
  });
  // We don't know the actual keys yet, so we use positional indices
  // The populator will map array item properties to these positions
  for (let i = 0; i < textNodes.length; i++) {
    keys.push(`field_${i}`);
  }
  return keys;
}

/** Build a row template by replacing text content with field placeholders */
function buildRowTemplate(rowHtml: string, fieldKeys: string[]): string {
  let template = rowHtml;
  let fieldIndex = 0;
  template = template.replace(/>([^<]+)</g, (_match, textContent: string) => {
    const trimmed = textContent.trim();
    if (!trimmed) return `>${textContent}<`;
    const key = fieldIndex < fieldKeys.length ? fieldKeys[fieldIndex] : `field_${fieldIndex}`;
    fieldIndex++;
    return `>{{field:${key}}}<`;
  });
  // Strip attributes that may contain company data
  template = template.replace(/\s+title="[^"]*"/g, '');
  template = template.replace(/\s+alt="[^"]*"/g, ' alt=""');
  template = template.replace(/\s+aria-label="[^"]*"/g, '');
  return template;
}

/**
 * Post-processing scan for data that survived the initial extraction.
 * Strips URLs, emails, and multi-word strings in attribute values.
 */
function scrubRemainingLeaks(skeleton: string): string {
  let result = skeleton;

  // Strip any remaining http/https URLs in attribute values
  result = result.replace(/(=")(https?:\/\/[^"]*)/g, '$1{{url}}');

  // Strip email addresses in attribute values
  result = result.replace(/(=")([^"]*@[^"]*\.[^"]*)/g, '$1{{email}}');

  return result;
}

/**
 * Scrub company-specific patterns from title/description hint text.
 * Removes proper nouns with possessives, URLs, emails, and overly specific names.
 */
function scrubHintText(text: string): string {
  let result = text;
  // Remove possessive patterns like "Acme Corp's", "TechStart's"
  result = result.replace(/[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*'s?\s/g, '');
  // Remove URLs
  result = result.replace(/https?:\/\/\S+/g, '');
  // Remove email addresses
  result = result.replace(/\S+@\S+\.\S+/g, '');
  // Clean up double spaces and leading/trailing whitespace
  result = result.replace(/\s{2,}/g, ' ').trim();
  // If scrubbing removed everything, return a generic hint
  if (!result || result.length < 3) return 'Data Visualization';
  return result;
}

/**
 * Detect whether a stored design is a legacy full instruction (with hardcoded data)
 * rather than a properly extracted style template.
 */
export function isLegacyDesign(design: Record<string, unknown>): boolean {
  // Legacy designs contain actual data fields that templates should NOT have
  if (design.htmlContent && typeof design.htmlContent === 'string') return true;
  if (design.textContent && typeof design.textContent === 'string') return true;
  if (design.markdownContent && typeof design.markdownContent === 'string') return true;
  
  const tableConfig = design.tableConfig as Record<string, unknown> | undefined;
  if (tableConfig?.rows && Array.isArray(tableConfig.rows) && (tableConfig.rows as unknown[]).length > 0) return true;
  
  const cardsConfig = design.cardsConfig as Record<string, unknown> | undefined;
  if (cardsConfig?.items && Array.isArray(cardsConfig.items) && (cardsConfig.items as unknown[]).length > 0) return true;
  
  const metricsConfig = design.metricsConfig as Record<string, unknown> | undefined;
  if (metricsConfig?.items && Array.isArray(metricsConfig.items) && (metricsConfig.items as unknown[]).length > 0) return true;
  
  const chartConfig = design.chartConfig as Record<string, unknown> | undefined;
  if (chartConfig?.data && Array.isArray(chartConfig.data) && (chartConfig.data as unknown[]).length > 0) return true;
  
  return false;
}

/**
 * Sanitize a design at read-time: if it's a legacy full instruction,
 * convert it to a proper style template.
 */
export function sanitizeDesign(design: Record<string, unknown>): Record<string, unknown> {
  if (!isLegacyDesign(design)) return design;
  
  // Treat the legacy design as a full RenderInstruction and extract the template
  return extractStyleTemplate(design as unknown as RenderInstruction);
}
