// Hook for AutoMagic JSON rendering with caching (L1: in-memory, L2: sessionStorage, L3: database)
import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { RenderInstruction, AutoMagicResult } from '@/components/automagic/types';
import { populateTemplate } from '@/components/automagic/populateTemplate';

// Cache version - increment to invalidate stale entries after breaking changes
const CACHE_VERSION = 7;
const SESSION_PREFIX = `automagic_v${CACHE_VERSION}_`;

// Extract structural schema key from data (ignores values, only field names + types)
function extractSchemaKey(data: unknown): string {
  if (Array.isArray(data)) {
    if (data.length === 0) return '[]';
    const sample = data[0];
    if (sample && typeof sample === 'object') {
      return '[{' + Object.keys(sample as Record<string, unknown>).sort().join(',') + '}]';
    }
    return `[${typeof data[0]}]`;
  }
  if (data && typeof data === 'object') {
    const keys = Object.entries(data as Record<string, unknown>)
      .map(([k, v]) => {
        if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'object') {
          return k + ':[{' + Object.keys(v[0] as Record<string, unknown>).sort().join(',') + '}]';
        }
        if (Array.isArray(v)) return k + ':[]';
        return k + ':' + typeof v;
      })
      .sort()
      .join(',');
    return '{' + keys + '}';
  }
  return typeof data + '';
}

// Simple hash function for cache keys
function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash.toString(36);
}

function getCacheKey(_schemaKey: string, hint: string): string {
  // Use contextHint alone (datapoint name + domain) as cache key to ensure
  // all companies share the same template regardless of driver differences
  return `${SESSION_PREFIX}${hashString(hint)}`;
}

// L1: In-memory cache (fastest, lost on navigation)
const memoryCache = new Map<string, RenderInstruction>();

// L2: sessionStorage helpers (persist across navigation within tab)
function getSessionCache(key: string): RenderInstruction | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as RenderInstruction;
  } catch {
    return null;
  }
}

function setSessionCache(key: string, instruction: RenderInstruction): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(instruction));
  } catch {
    // sessionStorage full or unavailable — silently ignore
  }
}

// L3: Database cache helpers (persistent across sessions)
async function getDbCache(key: string): Promise<RenderInstruction | null> {
  try {
    const { data, error } = await supabase
      .from('automagic_render_cache')
      .select('instruction')
      .eq('cache_key', key)
      .maybeSingle();
    if (error || !data) return null;
    return data.instruction as unknown as RenderInstruction;
  } catch {
    return null;
  }
}

async function setDbCache(key: string, instruction: RenderInstruction): Promise<void> {
  try {
    // Store raw template in DB (not populated) for cross-company reuse
    const cacheData = { ...instruction } as Record<string, unknown>;
    if ((instruction as any)._rawHtmlTemplate) {
      cacheData.htmlContent = (instruction as any)._rawHtmlTemplate;
      cacheData._needsPopulation = true;
      delete cacheData._rawHtmlTemplate;
    }
    await (supabase
      .from('automagic_render_cache') as any)
      .upsert({ cache_key: key, instruction: cacheData as unknown }, { onConflict: 'cache_key' });
  } catch {
    // silently ignore
  }
}

interface UseAutoMagicRenderOptions {
  contextHint?: string;
  enabled?: boolean;
  /** If false, analysis won't run automatically - use triggerAnalysis() instead */
  autoRun?: boolean;
}

export function useAutoMagicRender(
  jsonData: unknown,
  options: UseAutoMagicRenderOptions = {}
): AutoMagicResult & { triggerAnalysis: () => Promise<void> } {
  const { contextHint, enabled = true, autoRun = true } = options;
  
  const [instruction, setInstruction] = useState<RenderInstruction | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const abortControllerRef = useRef<AbortController | null>(null);

  const analyze = useCallback(async () => {
    if (!jsonData || !enabled) {
      setInstruction(null);
      setIsLoading(false);
      return;
    }

    const jsonString = typeof jsonData === 'string' ? jsonData : JSON.stringify(jsonData);
    const schemaKey = extractSchemaKey(jsonData);
    const cacheKey = getCacheKey(schemaKey, contextHint || '');

    // L1: check in-memory cache
    if (memoryCache.has(cacheKey)) {
      setInstruction(memoryCache.get(cacheKey)!);
      setIsLoading(false);
      setError(null);
      return;
    }

    // L2: check sessionStorage
    const sessionCached = getSessionCache(cacheKey);
    if (sessionCached) {
      memoryCache.set(cacheKey, sessionCached); // promote to L1
      setInstruction(sessionCached);
      setIsLoading(false);
      setError(null);
      return;
    }

    // L3: check database cache (persistent across sessions)
    const dbCached = await getDbCache(cacheKey);
    if (dbCached) {
      let resolved = dbCached;
      // Re-populate if DB cache stored a raw template
      if ((dbCached as any)._needsPopulation && dbCached.type === 'html' && (dbCached as any).htmlContent) {
        const rawTemplate = (dbCached as any).htmlContent as string;
        (resolved as any)._rawHtmlTemplate = rawTemplate;
        const populated = populateTemplate({ type: 'html', htmlTemplate: rawTemplate }, jsonData);
        if (populated) {
          resolved = { ...resolved, htmlContent: populated.htmlContent } as any;
        }
        delete (resolved as any)._needsPopulation;
      }
      memoryCache.set(cacheKey, resolved); // promote to L1
      setSessionCache(cacheKey, resolved); // promote to L2
      setInstruction(resolved);
      setIsLoading(false);
      setError(null);
      return;
    }

    // Cancel any previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    setIsLoading(true);
    setError(null);

    try {
      const body: Record<string, unknown> = { jsonData, contextHint };
      const { data, error: invokeError } = await supabase.functions.invoke('analyze-json', {
        body,
      });

      if (invokeError) {
        throw new Error(invokeError.message);
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      if (data?.instruction) {
        let finalInstruction = data.instruction;
        
        // Post-AI type enforcement: if AI disobeyed and returned non-HTML but included valid HTML template, override
        if (finalInstruction.type !== 'html' && finalInstruction.htmlContent &&
            (finalInstruction.htmlContent.includes('{{field:') || finalInstruction.htmlContent.includes('{{#each'))) {
          console.log('[useAutoMagicRender] Overriding type to html — AI returned non-HTML type with valid HTML template');
          finalInstruction.type = 'html';
        }
        
        // Client-side template population: if AI returned HTML with placeholders, populate with real data
        if (finalInstruction.type === 'html' && finalInstruction.htmlContent &&
            (finalInstruction.htmlContent.includes('{{field:') || finalInstruction.htmlContent.includes('{{#each'))) {
          console.log('[useAutoMagicRender] Populating HTML template with real data');
          // Preserve raw template BEFORE population (for preset saving & DB cache)
          finalInstruction._rawHtmlTemplate = finalInstruction.htmlContent;
          
          const populated = populateTemplate(
            { type: 'html', htmlTemplate: finalInstruction.htmlContent },
            jsonData
          );
          if (populated) {
            finalInstruction = { ...finalInstruction, htmlContent: populated.htmlContent, _rawHtmlTemplate: finalInstruction._rawHtmlTemplate };
          }
        } else if (finalInstruction.type === 'html' && finalInstruction.htmlContent) {
          // Placeholder validation: warn if AI returned HTML without placeholders
          console.warn('[useAutoMagicRender] AI returned HTML without {{field:}} placeholders — template may contain hardcoded data');
        }
        
        memoryCache.set(cacheKey, finalInstruction);
        setSessionCache(cacheKey, finalInstruction);
        // Store raw template in DB cache for cross-company reuse
        setDbCache(cacheKey, finalInstruction);
        setInstruction(finalInstruction);
      } else {
        const fallback: RenderInstruction = {
          type: 'text',
          textContent: jsonString,
          title: 'Data',
          description: 'Displaying raw data'
        };
        setInstruction(fallback);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      console.error('AutoMagic analysis error:', err);
      setError(err instanceof Error ? err.message : 'Analysis failed');
      
      const fallback: RenderInstruction = {
        type: 'text',
        textContent: jsonString,
        title: 'Data',
        description: 'Showing raw data (analysis unavailable)'
      };
      setInstruction(fallback);
    } finally {
      setIsLoading(false);
    }
  }, [jsonData, contextHint, enabled]);

  const triggerAnalysis = useCallback(async () => {
    if (!enabled || !jsonData) return;
    await analyze();
  }, [enabled, jsonData, analyze]);

  useEffect(() => {
    if (autoRun) {
      analyze();
    }

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [analyze, autoRun]);

  return { instruction, isLoading, error, triggerAnalysis };
}

// Clear both cache layers
export function clearAutoMagicCache(): void {
  memoryCache.clear();
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(SESSION_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => sessionStorage.removeItem(k));
  } catch {
    // ignore
  }
}
