// Hook for AutoMagic redesign functionality
import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { RenderInstruction } from '@/components/automagic/types';
import { populateTemplate } from '@/components/automagic/populateTemplate';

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

// In-memory cache for redesigns
const redesignCache = new Map<string, RenderInstruction>();

interface UseAutoMagicRedesignOptions {
  onSuccess?: (instruction: RenderInstruction) => void;
  onError?: (error: string) => void;
}

interface RedesignParams {
  jsonData: unknown;
  currentType: string;
  userRequest: string;
  preferredType?: string;
}

export function useAutoMagicRedesign(options: UseAutoMagicRedesignOptions = {}) {
  const { onSuccess, onError } = options;
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redesign = useCallback(async (params: RedesignParams): Promise<RenderInstruction | null> => {
    const { jsonData, currentType, userRequest, preferredType } = params;
    
    // Create cache key
    const jsonString = typeof jsonData === 'string' ? jsonData : JSON.stringify(jsonData);
    const cacheKey = hashString(jsonString + currentType + userRequest + (preferredType || ''));

    // Check cache first
    if (redesignCache.has(cacheKey)) {
      const cached = redesignCache.get(cacheKey)!;
      onSuccess?.(cached);
      return cached;
    }

    setIsLoading(true);
    setError(null);

    try {
      const body: Record<string, unknown> = { jsonData, currentType, userRequest, preferredType };
      const { data, error: invokeError } = await supabase.functions.invoke('redesign-json', {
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
        
        // Client-side template population for HTML with placeholders
        if (finalInstruction.type === 'html' && finalInstruction.htmlContent &&
            (finalInstruction.htmlContent.includes('{{field:') || finalInstruction.htmlContent.includes('{{#each'))) {
          console.log('[useAutoMagicRedesign] Populating HTML template with real data');
          // Preserve raw template before population
          finalInstruction._rawHtmlTemplate = finalInstruction.htmlContent;
          
          const populated = populateTemplate(
            { type: 'html', htmlTemplate: finalInstruction.htmlContent },
            jsonData
          );
          if (populated) {
            finalInstruction = { ...finalInstruction, htmlContent: populated.htmlContent, _rawHtmlTemplate: finalInstruction._rawHtmlTemplate };
          }
        }
        
        redesignCache.set(cacheKey, finalInstruction);
        onSuccess?.(finalInstruction);
        return finalInstruction;
      }

      throw new Error('No instruction returned from AI');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Redesign failed';
      setError(errorMessage);
      onError?.(errorMessage);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [onSuccess, onError]);

  const clearCache = useCallback(() => {
    redesignCache.clear();
  }, []);

  return {
    redesign,
    isLoading,
    error,
    clearCache
  };
}

// Clear cache utility (exported for external use)
export function clearRedesignCache(): void {
  redesignCache.clear();
}
