/**
 * Recursively flattens nested data into a single-level Record.
 * Arrays are preserved as-is; nested objects get their keys merged
 * with the parent separated by underscores.
 */
export function flattenData(
  data: unknown,
  prefix = '',
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  if (data == null || typeof data !== 'object') {
    return result;
  }

  if (Array.isArray(data)) {
    // Top-level array: store as "_items"
    result[prefix ? prefix : '_items'] = data;
    return result;
  }

  const obj = data as Record<string, unknown>;
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}_${key}` : key;

    if (Array.isArray(value)) {
      result[fullKey] = value;
    } else if (value !== null && typeof value === 'object') {
      Object.assign(result, flattenData(value, fullKey));
    } else {
      result[fullKey] = value;
    }
  }

  return result;
}
