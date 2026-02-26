import type { RenderInstruction, TableColumn, ChartDataPoint, MetricItem, CardItem } from './types';

/**
 * Deterministic template populator.
 * Takes a style template (from a committed design) + raw company data
 * and produces a RenderInstruction WITHOUT any AI call.
 * 
 * This ensures identical layout for every company using the same preset.
 */
export function populateTemplate(
  template: Record<string, unknown>,
  data: unknown
): RenderInstruction | null {
  const type = template.type as RenderInstruction['type'];
  if (!type) return null;

  const flatData = flattenData(data);
  const arrayData = extractArray(data);

  const result: RenderInstruction = { type };

  // Restore title/description from hints
  if (template.titleHint) result.title = String(template.titleHint);
  if (template.descriptionHint) result.description = String(template.descriptionHint);

  switch (type) {
    case 'table':
      result.tableConfig = populateTable(template, arrayData, flatData);
      break;

    case 'chart':
      result.chartConfig = populateChart(template, arrayData);
      break;

    case 'metrics':
      result.metricsConfig = populateMetrics(template, flatData);
      break;

    case 'cards':
      result.cardsConfig = populateCards(template, arrayData, flatData);
      break;

    case 'html':
      result.htmlContent = populateHtml(template, flatData, data);
      break;

    case 'markdown':
      result.markdownContent = populateMarkdown(flatData);
      break;

    case 'tree':
      result.treeData = data;
      break;

    case 'text':
    default:
      result.textContent = populateText(flatData);
      break;
  }

  return result;
}

// --- Helpers ---

/** Flatten nested object into key-value pairs */
function flattenData(data: unknown, prefix = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  if (data == null) return result;

  if (typeof data !== 'object') {
    result[prefix || 'value'] = data;
    return result;
  }

  if (Array.isArray(data)) {
    // Don't flatten arrays — keep them as-is
    result[prefix || 'items'] = data;
    return result;
  }

  const obj = data as Record<string, unknown>;
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value != null && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenData(value, fullKey));
    } else {
      result[fullKey] = value;
    }
  }
  return result;
}

/** Extract an array from data (find the first array if nested) */
function extractArray(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data.map(item => (typeof item === 'object' && item != null ? item : { value: item })) as Record<string, unknown>[];
  }
  if (data != null && typeof data === 'object') {
    // Find first array property
    for (const value of Object.values(data as Record<string, unknown>)) {
      if (Array.isArray(value) && value.length > 0) {
        return value.map(item => (typeof item === 'object' && item != null ? item : { value: item })) as Record<string, unknown>[];
      }
    }
  }
  return [];
}

// --- Type-specific populators ---

function populateTable(
  template: Record<string, unknown>,
  arrayData: Record<string, unknown>[],
  flatData: Record<string, unknown>
): RenderInstruction['tableConfig'] {
  const tableTemplate = template.tableTemplate as { columns?: TableColumn[] } | undefined;
  
  let columns: TableColumn[];
  if (tableTemplate?.columns?.length) {
    columns = tableTemplate.columns;
  } else {
    // Infer columns from first array item
    if (arrayData.length > 0) {
      columns = Object.keys(arrayData[0]).map(key => ({
        key,
        label: formatLabel(key),
      }));
    } else {
      columns = Object.keys(flatData).slice(0, 6).map(key => ({
        key,
        label: formatLabel(key),
      }));
    }
  }

  let rows: Record<string, unknown>[];
  if (arrayData.length > 0) {
    rows = arrayData;
  } else {
    // Single object as single row
    rows = [flatData];
  }

  return { columns, rows };
}

function populateChart(
  template: Record<string, unknown>,
  arrayData: Record<string, unknown>[]
): RenderInstruction['chartConfig'] {
  const chartTemplate = template.chartTemplate as {
    chartType?: string;
    xKey?: string;
    yKey?: string;
    title?: string;
  } | undefined;

  const chartType = (chartTemplate?.chartType || 'bar') as 'bar' | 'line' | 'pie' | 'area';
  const xKey = chartTemplate?.xKey || 'name';
  const yKey = chartTemplate?.yKey || 'value';

  const data: ChartDataPoint[] = arrayData.map(item => ({
    name: String(item[xKey] ?? item.name ?? ''),
    value: Number(item[yKey] ?? item.value ?? 0),
    [xKey]: item[xKey] as string | number ?? '',
    [yKey]: Number(item[yKey] ?? 0),
  }));

  return {
    chartType,
    data,
    xKey,
    yKey,
    title: chartTemplate?.title,
  };
}

function populateMetrics(
  template: Record<string, unknown>,
  flatData: Record<string, unknown>
): RenderInstruction['metricsConfig'] {
  const metricsTemplate = template.metricsTemplate as {
    itemCount?: number;
  } | undefined;

  const targetCount = metricsTemplate?.itemCount || 4;

  // Extract numeric/scored values as metrics
  const items: MetricItem[] = [];
  for (const [key, value] of Object.entries(flatData)) {
    if (items.length >= targetCount) break;
    
    const displayValue = formatMetricValue(value);
    if (displayValue !== null) {
      items.push({
        label: formatLabel(key),
        value: displayValue,
      });
    }
  }

  // If we didn't find enough numeric items, fill with string values
  if (items.length < targetCount) {
    for (const [key, value] of Object.entries(flatData)) {
      if (items.length >= targetCount) break;
      if (items.some(i => i.label === formatLabel(key))) continue;
      if (value != null && typeof value !== 'object') {
        items.push({
          label: formatLabel(key),
          value: String(value),
        });
      }
    }
  }

  return { items };
}

function populateCards(
  template: Record<string, unknown>,
  arrayData: Record<string, unknown>[],
  flatData: Record<string, unknown>
): RenderInstruction['cardsConfig'] {
  const cardsTemplate = template.cardsTemplate as {
    itemCount?: number;
    sampleKeys?: string[];
  } | undefined;

  const sampleKeys = cardsTemplate?.sampleKeys || ['title', 'subtitle', 'content'];
  
  const titleKey = sampleKeys.find(k => /title|name|label/i.test(k)) || sampleKeys[0] || 'title';
  const subtitleKey = sampleKeys.find(k => /subtitle|type|category/i.test(k)) || sampleKeys[1];
  const contentKey = sampleKeys.find(k => /content|description|value|summary/i.test(k)) || sampleKeys[2] || 'content';

  let items: CardItem[];

  if (arrayData.length > 0) {
    const targetCount = cardsTemplate?.itemCount || arrayData.length;
    items = arrayData.slice(0, targetCount).map(item => ({
      title: String(item[titleKey] ?? item.title ?? item.name ?? ''),
      subtitle: subtitleKey ? String(item[subtitleKey] ?? '') : undefined,
      content: String(item[contentKey] ?? item.content ?? item.description ?? item.value ?? ''),
    }));
  } else {
    // Single object — make one card per key-value pair
    items = Object.entries(flatData).slice(0, cardsTemplate?.itemCount || 4).map(([key, value]) => ({
      title: formatLabel(key),
      content: String(value ?? ''),
    }));
  }

  return { items };
}

function populateHtml(
  template: Record<string, unknown>,
  flatData: Record<string, unknown>,
  rawData: unknown
): string {
  // Handle legacy repeating templates (array-based data like competition matrices)
  if (template.isRepeating) {
    return populateRepeatingHtml(template, flatData);
  }

  const htmlTemplate = template.htmlTemplate as string | undefined;
  if (!htmlTemplate) {
    return buildFallbackHtml(flatData);
  }

  let result = htmlTemplate;

  // 1. Process {{#each ARRAY_KEY}}...{{/each}} blocks with nesting support
  result = processEachBlocks(result, flatData, rawData);

  // 1b. Process {{#if field:KEY}}...{{/if}} — nesting-aware
  result = processIfBlocks(result, flatData);

  // 1c. Process {{#unless field:KEY}}...{{/unless}} — nesting-aware
  result = processUnlessBlocks(result, flatData);

  // 2. Replace remaining scalar {{field:KEY}} placeholders
  result = result.replace(/\{\{field:([^}]+)\}\}/g, (_match, key: string) => {
    if (key in flatData && flatData[key] != null && typeof flatData[key] !== 'object') {
      return escapeHtml(String(flatData[key]));
    }
    const matchingKey = Object.keys(flatData).find(k => k.endsWith(`.${key}`) || k === key);
    if (matchingKey && flatData[matchingKey] != null && typeof flatData[matchingKey] !== 'object') {
      return escapeHtml(String(flatData[matchingKey]));
    }
    return '';
  });

  // 3. Replace indexed {{index:N}} placeholders positionally (legacy support)
  const values = Object.values(flatData).filter(v => v != null && typeof v !== 'object');
  result = result.replace(/\{\{index:(\d+)\}\}/g, (_match, indexStr: string) => {
    const idx = parseInt(indexStr, 10);
    if (idx < values.length) {
      return escapeHtml(String(values[idx]));
    }
    return '';
  });

  // 4. Legacy: Replace bare {{content}} placeholders positionally (backward compat)
  let legacyIndex = 0;
  result = result.replace(/\{\{content\}\}/g, () => {
    if (legacyIndex < values.length) {
      return escapeHtml(String(values[legacyIndex++]));
    }
    return '';
  });

  // 5. Replace utility placeholders
  result = result.replace(/\{\{alt\}\}/g, '');
  result = result.replace(/\{\{src\}\}/g, '');
  result = result.replace(/\{\{href\}\}/g, '#');
  result = result.replace(/\{\{url\}\}/g, '#');
  result = result.replace(/\{\{email\}\}/g, '');

  // 6. Strip Handlebars-style comments ({{!-- ... --}})
  result = result.replace(/\{\{!--[\s\S]*?--\}\}/g, '');

  // 7. Remove empty placeholder artifacts — strip visually empty containers
  result = result.replace(
    /<(p|span|div)\b[^>]*>\s*<\/\1>/g,
    ''
  );

  // 7. Safety net: strip any remaining unprocessed Handlebars-like tags
  result = result.replace(/\{\{#(?:if|unless|else)[^}]*\}\}/g, '');
  result = result.replace(/\{\{\/(?:if|unless|each)\}\}/g, '');

  return result;
}

/** Process {{#each}} blocks recursively, supporting nesting */
function processEachBlocks(html: string, flatData: Record<string, unknown>, rawData: unknown): string {
  // Find outermost {{#each}} blocks with proper nesting
  let result = '';
  let pos = 0;
  
  while (pos < html.length) {
    const eachStart = html.indexOf('{{#each ', pos);
    if (eachStart === -1) {
      result += html.slice(pos);
      break;
    }
    
    result += html.slice(pos, eachStart);
    
    // Find the array key
    const keyEnd = html.indexOf('}}', eachStart);
    if (keyEnd === -1) { result += html.slice(eachStart); break; }
    const arrayKey = html.slice(eachStart + 8, keyEnd).trim();
    const blockStart = keyEnd + 2;
    
    // Find matching {{/each}} accounting for nesting
    let depth = 1;
    let searchPos = blockStart;
    while (depth > 0 && searchPos < html.length) {
      const nextOpen = html.indexOf('{{#each ', searchPos);
      const nextClose = html.indexOf('{{/each}}', searchPos);
      if (nextClose === -1) break;
      if (nextOpen !== -1 && nextOpen < nextClose) {
        depth++;
        searchPos = nextOpen + 8;
      } else {
        depth--;
        if (depth === 0) {
          const blockContent = html.slice(blockStart, nextClose);
          // Resolve the array
          const array = findArrayInContext(arrayKey, flatData, rawData);
          if (array && array.length > 0) {
            result += array.map((item, index) => {
              const itemObj = typeof item === 'object' && item != null ? item as Record<string, unknown> : { value: item };
              // Recursively process nested {{#each}} blocks within item context
              let populated = processEachBlocks(blockContent, itemObj, item);
              // Process {{#if field:KEY}} and {{#unless field:KEY}} within item context
              populated = processIfBlocks(populated, itemObj);
              populated = processUnlessBlocks(populated, itemObj);
              // Replace {{field:KEY}} with item values
              populated = populated.replace(/\{\{field:([^}]+)\}\}/g, (_m, key: string) => {
                // Treat {{field:this}} as alias for {{this}} on primitive items
                if (key === 'this') {
                  if (typeof item !== 'object' || item === null) {
                    return escapeHtml(String(item));
                  }
                  return '';
                }
                if (key in itemObj && itemObj[key] != null && typeof itemObj[key] !== 'object') {
                  return escapeHtml(String(itemObj[key]));
                }
                return '';
              });
              // Replace {{@index}} with 1-based index
              populated = populated.replace(/\{\{@index\}\}/g, String(index + 1));
              // Replace {{this}} with the raw item value (for string/number arrays)
              if (typeof item !== 'object' || item === null) {
                populated = populated.replace(/\{\{this\}\}/g, escapeHtml(String(item)));
              } else {
                populated = populated.replace(/\{\{this\}\}/g, '');
              }
              // Process {{#if (eq FIELD 'VALUE')}}CONTENT{{/if}} conditionals
              populated = processConditionals(populated, itemObj);
              return populated;
            }).join('\n');
          }
          searchPos = nextClose + 9;
        } else {
          searchPos = nextClose + 9;
        }
      }
    }
    pos = searchPos;
  }
  
  return result;
}

/** Process {{#if (eq FIELD 'VALUE')}}CONTENT{{/if}} conditionals */
function processConditionals(html: string, context: Record<string, unknown>): string {
  return html.replace(
    /\{\{#if\s+\(eq\s+(\w+)\s+'([^']+)'\)\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_match, field: string, value: string, content: string) => {
      const fieldValue = context[field];
      if (fieldValue != null && String(fieldValue).toLowerCase() === value.toLowerCase()) {
        return content;
      }
      return '';
    }
  );
}

/** Process {{#if field:KEY}}...{{/if}} blocks with nesting support */
function processIfBlocks(html: string, flatData: Record<string, unknown>): string {
  return processConditionalBlocks(html, flatData, 'if', (value) => {
    return value != null && String(value).trim() !== '';
  });
}

/** Process {{#unless field:KEY}}...{{/unless}} blocks with nesting support */
function processUnlessBlocks(html: string, flatData: Record<string, unknown>): string {
  return processConditionalBlocks(html, flatData, 'unless', (value) => {
    return value == null || String(value).trim() === '';
  });
}

/** Generic nesting-aware conditional block processor */
function processConditionalBlocks(
  html: string,
  flatData: Record<string, unknown>,
  tag: 'if' | 'unless',
  predicate: (value: unknown) => boolean
): string {
  const openPattern = tag === 'if' ? '{{#if field:' : '{{#unless ';
  const openPatternAlt = tag === 'unless' ? '{{#unless field:' : null;
  const closeTag = tag === 'if' ? '{{/if}}' : '{{/unless}}';

  let result = '';
  let pos = 0;

  while (pos < html.length) {
    // Find next opening tag
    let openIdx = html.indexOf(openPattern, pos);
    if (openPatternAlt) {
      const altIdx = html.indexOf(openPatternAlt, pos);
      if (altIdx !== -1 && (openIdx === -1 || altIdx < openIdx)) openIdx = altIdx;
    }
    if (openIdx === -1) {
      result += html.slice(pos);
      break;
    }

    result += html.slice(pos, openIdx);

    // Extract key
    const keyEnd = html.indexOf('}}', openIdx);
    if (keyEnd === -1) { result += html.slice(openIdx); break; }

    const tagContent = html.slice(openIdx, keyEnd);
    // Extract key from either "{{#if field:KEY" or "{{#unless field:KEY" or "{{#unless KEY"
    const keyMatch = tagContent.match(/\{\{#(?:if|unless)\s+(?:field:)?(\S+)/);
    const key = keyMatch ? keyMatch[1] : '';
    const blockStart = keyEnd + 2;

    // Find matching close tag accounting for nesting
    let depth = 1;
    let searchPos = blockStart;
    let blockEnd = -1;

    while (depth > 0 && searchPos < html.length) {
      const nextOpen = findNextConditionalOpen(html, searchPos, tag);
      const nextClose = html.indexOf(closeTag, searchPos);
      if (nextClose === -1) break;
      if (nextOpen !== -1 && nextOpen < nextClose) {
        depth++;
        searchPos = nextOpen + 5; // skip past the opening
      } else {
        depth--;
        if (depth === 0) {
          blockEnd = nextClose;
        }
        searchPos = nextClose + closeTag.length;
      }
    }

    if (blockEnd === -1) {
      // Malformed — skip the opening tag
      result += html.slice(openIdx, blockStart);
      pos = blockStart;
      continue;
    }

    const blockContent = html.slice(blockStart, blockEnd);
    const value = flatData[key] ?? flatData[Object.keys(flatData).find(k => k.endsWith(`.${key}`)) || ''];

    if (predicate(value)) {
      // Recursively process inner conditional blocks
      result += processConditionalBlocks(blockContent, flatData, tag, predicate);
    }

    pos = blockEnd + closeTag.length;
  }

  return result;
}

/** Find the next opening conditional tag of the given type */
function findNextConditionalOpen(html: string, from: number, tag: 'if' | 'unless'): number {
  const pattern = tag === 'if' ? '{{#if field:' : '{{#unless ';
  const idx = html.indexOf(pattern, from);
  if (tag === 'unless') {
    const altIdx = html.indexOf('{{#unless field:', from);
    if (altIdx !== -1 && (idx === -1 || altIdx < idx)) return altIdx;
  }
  return idx;
}

/** Find an array by key, checking multiple contexts */
function findArrayInContext(arrayKey: string, flatData: Record<string, unknown>, rawData: unknown): unknown[] | null {
  // "this" means the root data itself (same as "items")
  if (arrayKey === 'this') {
    if (Array.isArray(rawData)) return rawData;
    for (const value of Object.values(flatData)) {
      if (Array.isArray(value) && value.length > 0) return value;
    }
    return null;
  }
  // Direct key in flat data
  if (arrayKey in flatData && Array.isArray(flatData[arrayKey])) {
    return flatData[arrayKey] as unknown[];
  }
  // "items" key for root arrays
  if (arrayKey === 'items') {
    if (Array.isArray(rawData)) return rawData;
    for (const value of Object.values(flatData)) {
      if (Array.isArray(value) && value.length > 0) return value;
    }
  }
  // Suffix match
  for (const [key, value] of Object.entries(flatData)) {
    if (key.endsWith(`.${arrayKey}`) && Array.isArray(value)) return value;
  }
  // Check raw data directly
  if (rawData && typeof rawData === 'object' && !Array.isArray(rawData)) {
    const raw = rawData as Record<string, unknown>;
    if (arrayKey in raw && Array.isArray(raw[arrayKey])) return raw[arrayKey] as unknown[];
  }
  // Last resort: if rawData is an array, return it regardless of key name
  if (Array.isArray(rawData)) return rawData;
  // Or if flatData has exactly one array, use it
  for (const value of Object.values(flatData)) {
    if (Array.isArray(value) && value.length > 0) return value;
  }
  return null;
}

/** Find an array in the data by key name */
function findArrayByKey(flatData: Record<string, unknown>, arrayKey: string): unknown[] | null {
  // Direct key match
  if (arrayKey in flatData && Array.isArray(flatData[arrayKey])) {
    return flatData[arrayKey] as unknown[];
  }
  // If arrayKey is "items" and root data was an array, it's stored under "items"
  if (arrayKey === 'items') {
    for (const value of Object.values(flatData)) {
      if (Array.isArray(value) && value.length > 0) {
        return value;
      }
    }
  }
  // Try suffix match
  for (const [key, value] of Object.entries(flatData)) {
    if (key.endsWith(`.${arrayKey}`) && Array.isArray(value)) {
      return value;
    }
  }
  return null;
}

/**
 * Populate a repeating HTML template by cloning the row template for each array item.
 */
function populateRepeatingHtml(
  template: Record<string, unknown>,
  flatData: Record<string, unknown>
): string {
  const wrapperTemplate = template.htmlWrapperTemplate as string;
  const rowTemplate = template.htmlRowTemplate as string;

  if (!wrapperTemplate || !rowTemplate) {
    return buildFallbackHtml(flatData);
  }

  // Find the array data
  let arrayData: Record<string, unknown>[] = [];
  for (const value of Object.values(flatData)) {
    if (Array.isArray(value) && value.length > 0) {
      arrayData = value.map(item =>
        typeof item === 'object' && item != null ? item as Record<string, unknown> : { value: item }
      );
      break;
    }
  }

  if (arrayData.length === 0) {
    return buildFallbackHtml(flatData);
  }

  // For each array item, clone the row template and fill placeholders
  const renderedRows = arrayData.map(item => {
    let row = rowTemplate;
    // Get the scalar values from this item in consistent key order
    const itemValues: string[] = [];
    for (const val of Object.values(item)) {
      if (val != null && typeof val !== 'object') {
        itemValues.push(String(val));
      }
    }
    // Replace {{field:field_N}} placeholders with positional values
    row = row.replace(/\{\{field:field_(\d+)\}\}/g, (_match, indexStr: string) => {
      const idx = parseInt(indexStr, 10);
      if (idx < itemValues.length) {
        return escapeHtml(itemValues[idx]);
      }
      return '';
    });
    // Also replace any named {{field:KEY}} placeholders by matching against item keys
    row = row.replace(/\{\{field:([^}]+)\}\}/g, (_match, key: string) => {
      if (key in item && item[key] != null && typeof item[key] !== 'object') {
        return escapeHtml(String(item[key]));
      }
      // Try suffix match
      const matchingKey = Object.keys(item).find(k => k.endsWith(key) || k === key);
      if (matchingKey && item[matchingKey] != null && typeof item[matchingKey] !== 'object') {
        return escapeHtml(String(item[matchingKey]));
      }
      return '';
    });
    return row;
  }).join('\n        ');

  // Insert rendered rows into wrapper
  let result = wrapperTemplate.replace('{{rows}}', renderedRows);

  // Clean utility placeholders
  result = result.replace(/\{\{alt\}\}/g, '');
  result = result.replace(/\{\{src\}\}/g, '');
  result = result.replace(/\{\{href\}\}/g, '#');
  result = result.replace(/\{\{url\}\}/g, '#');
  result = result.replace(/\{\{email\}\}/g, '');

  return result;
}

function populateMarkdown(flatData: Record<string, unknown>): string {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(flatData)) {
    if (value == null || typeof value === 'object') continue;
    lines.push(`**${formatLabel(key)}:** ${value}`);
  }
  return lines.join('\n\n');
}

function populateText(flatData: Record<string, unknown>): string {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(flatData)) {
    if (value == null || typeof value === 'object') continue;
    lines.push(`${formatLabel(key)}: ${value}`);
  }
  return lines.join('\n');
}

// --- Formatting helpers ---

function formatLabel(key: string): string {
  // Remove prefix (e.g., "market.growth_rate" -> "Growth Rate")
  const lastPart = key.includes('.') ? key.split('.').pop()! : key;
  return lastPart
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, c => c.toUpperCase());
}

function formatMetricValue(value: unknown): string | null {
  if (typeof value === 'number') {
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
    if (Number.isInteger(value)) return String(value);
    return value.toFixed(2);
  }
  if (typeof value === 'string' && /^[\d,.]+%?$/.test(value.trim())) {
    return value.trim();
  }
  return null;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildFallbackHtml(flatData: Record<string, unknown>): string {
  const entries = Object.entries(flatData).filter(([, v]) => v != null && typeof v !== 'object');
  const cells = entries.slice(0, 8).map(([key, value]) => 
    `<div class="p-3 rounded-lg bg-muted/50"><div class="text-xs text-muted-foreground">${escapeHtml(formatLabel(key))}</div><div class="text-sm font-medium mt-1">${escapeHtml(String(value))}</div></div>`
  ).join('');
  return `<div class="grid grid-cols-2 md:grid-cols-4 gap-3">${cells}</div>`;
}
