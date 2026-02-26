import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { SSOTCompanyDataField } from './useSSOTData';

export interface SSOTDomainGroup {
  domain: string;
  displayName: string;
  fields: SSOTCompanyDataField[];
  domainScore?: number | null;
  lastSynced?: string;
}

/**
 * Builds hierarchical structure from flat fields:
 * - L2 fields become parents
 * - L3 fields with matching field_key prefix become children
 * - L1, L1C, L4 fields remain flat
 */
function buildHierarchy(fields: SSOTCompanyDataField[]): SSOTCompanyDataField[] {
  const l2Fields = fields.filter(f => f.level === 'L2');
  const l3Fields = fields.filter(f => f.level === 'L3');
  const otherFields = fields.filter(f => !['L2', 'L3'].includes(f.level));
  
  // Match L3 fields to their L2 parents by field_key prefix
  const l2WithChildren = l2Fields.map(l2 => ({
    ...l2,
    children: l3Fields.filter(l3 => l3.field_key.startsWith(l2.field_key + '_'))
  }));
  
  // Combine: other fields first, then L2 with nested L3
  const result = [...otherFields, ...l2WithChildren];
  
  // Sort by field_key for consistent ordering
  return result.sort((a, b) => a.field_key.localeCompare(b.field_key));
}

// Fetch SSOT company data for admin view, grouped by domain
export function useSSOTCompanyDataAdmin(companyId: string | undefined) {
  return useQuery({
    queryKey: ['ssot-company-data-admin', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<SSOTDomainGroup[]> => {
      const { data, error } = await supabase
        .from('ssot_company_data')
        .select('*')
        .eq('company_id', companyId!)
        .order('domain')
        .order('field_key');

      if (error) throw error;
      if (!data || data.length === 0) return [];

      // Group by domain
      const domainMap = new Map<string, SSOTCompanyDataField[]>();
      
      for (const item of data) {
        const field: SSOTCompanyDataField = {
          id: item.id,
          company_id: item.company_id,
          schema_version: item.schema_version,
          domain: item.domain,
          field_key: item.field_key,
          display_name: item.display_name,
          level: item.level,
          field_type: item.field_type,
          is_scored: item.is_scored || false,
          value: item.value,
          score: item.score,
          score_reasoning: item.score_reasoning,
          confidence: item.confidence,
        field_version: item.field_version || 1,
        synced_at: item.synced_at,
        is_primary_score: item.is_primary_score || false,
        is_primary_description: item.is_primary_description || false,
      };

        if (!domainMap.has(item.domain)) {
          domainMap.set(item.domain, []);
        }
        domainMap.get(item.domain)!.push(field);
      }

      // Convert to array of domain groups with hierarchy
      const groups: SSOTDomainGroup[] = [];
      
      for (const [domain, fields] of domainMap.entries()) {
        // Find domain score field
        const scoreField = fields.find(f => f.field_key === 'domain_score');
        
        // Get most recent sync time
        const lastSynced = fields.reduce((latest, f) => {
          return new Date(f.synced_at) > new Date(latest) ? f.synced_at : latest;
        }, fields[0].synced_at);

        // Format display name from domain key
        const displayName = domain
          .split('_')
          .map(word => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');

        // Build hierarchy and exclude domain-level fields from list
        const hierarchicalFields = buildHierarchy(
          fields.filter(f => !f.field_key.startsWith('domain_'))
        );

        groups.push({
          domain,
          displayName,
          fields: hierarchicalFields,
          domainScore: scoreField?.score ?? null,
          lastSynced,
        });
      }

      // Sort alphabetically
      return groups.sort((a, b) => a.displayName.localeCompare(b.displayName));
    },
  });
}
