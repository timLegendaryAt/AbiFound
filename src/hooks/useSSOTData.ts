import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Json } from '@/integrations/supabase/types';

// Types for SSOT data
export interface SSOTSchemaField {
  field_key: string;
  display_name: string;
  level: string;
  field_type: string;
  is_scored: boolean;
  parent_field_key?: string;
  evaluation_method?: string;
  description?: string;
  is_primary_score?: boolean;       // When true, this L3's score is canonical for parent L2
  is_primary_description?: boolean; // When true, this L3's value is canonical for parent L2
  children?: SSOTSchemaField[];     // L2 fields contain nested L3 children
}

export interface SSOTSchemaDomain {
  domain: string;
  display_name: string;
  field_count: number;
  fields: SSOTSchemaField[];
  description?: string;
  color?: string;
  icon_name?: string;
}

export interface SSOTSchema {
  id: string;
  version: string;
  domains: SSOTSchemaDomain[];
  created_at: string;
}

export interface SSOTContextFactDefinition {
  id: string;
  schema_version: string;
  fact_key: string;
  display_name: string | null;
  fact_type: string;
  category: string | null;
  default_domains: string[];
  allowed_values: string[] | null;
  created_at: string;
}

export interface SSOTCompanyDataField {
  id: string;
  company_id: string;
  schema_version: string;
  domain: string;
  field_key: string;
  display_name: string | null;
  level: string;
  field_type: string;
  is_scored: boolean;
  value: Json;
  score: number | null;
  score_reasoning: string | null;
  confidence: number | null;
  field_version: number;
  synced_at: string;
  is_primary_score?: boolean;         // When true, this L3's score is canonical for parent L2
  is_primary_description?: boolean;   // When true, this L3's value is canonical for parent L2
  children?: SSOTCompanyDataField[];  // For UI grouping of L3 children under L2 parents
}

export interface SSOTContextFact {
  id: string;
  company_id: string;
  fact_key: string;
  display_name: string | null;
  value: Json;
  category: string | null;
  domains: string[];
  synced_at: string;
}

// Build hierarchy from flat fields using parent_field_key
function buildSchemaHierarchy(fields: SSOTSchemaField[]): SSOTSchemaField[] {
  // Create a map of field_key to field for quick lookup
  // Preserve existing children arrays from schema, only initialize empty if not present
  const fieldMap = new Map<string, SSOTSchemaField>();
  fields.forEach(f => fieldMap.set(f.field_key, { ...f, children: f.children || [] }));

  // Separate L3 fields (children) from top-level fields
  const topLevelFields: SSOTSchemaField[] = [];
  
  fields.forEach(field => {
    const fieldCopy = fieldMap.get(field.field_key)!;
    
    if (field.parent_field_key && fieldMap.has(field.parent_field_key)) {
      // This is a child field - add to parent's children
      const parent = fieldMap.get(field.parent_field_key)!;
      if (!parent.children) parent.children = [];
      parent.children.push(fieldCopy);
    } else {
      // This is a top-level field
      topLevelFields.push(fieldCopy);
    }
  });

  // Clean up empty children arrays recursively
  topLevelFields.forEach(f => {
    if (f.children && f.children.length === 0) {
      delete f.children;
    } else if (f.children) {
      f.children.forEach(child => {
        if (child.children && child.children.length === 0) {
          delete child.children;
        }
      });
    }
  });

  return topLevelFields;
}

// Fetch the latest SSOT schema
export function useSSOTSchema() {
  return useQuery({
    queryKey: ['ssot-schema'],
    queryFn: async (): Promise<SSOTSchema | null> => {
      const { data, error } = await supabase
        .from('ssot_schema')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      
      if (!data) return null;
      
      // Parse domains and build hierarchy for each
      const rawDomains = data.domains as unknown as SSOTSchemaDomain[];
      const domainsWithHierarchy = rawDomains.map(domain => ({
        ...domain,
        fields: buildSchemaHierarchy(domain.fields),
      }));
      
      return {
        id: data.id,
        version: data.version,
        domains: domainsWithHierarchy,
        created_at: data.created_at,
      };
    },
  });
}

// Fetch all schema versions
export function useSSOTSchemaVersions() {
  return useQuery({
    queryKey: ['ssot-schema-versions'],
    queryFn: async (): Promise<{ version: string; created_at: string }[]> => {
      const { data, error } = await supabase
        .from('ssot_schema')
        .select('version, created_at')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    },
  });
}

// Fetch context fact definitions for the latest schema version
export function useSSOTContextFactDefinitions(schemaVersion?: string) {
  return useQuery({
    queryKey: ['ssot-context-fact-definitions', schemaVersion],
    enabled: !!schemaVersion,
    queryFn: async (): Promise<SSOTContextFactDefinition[]> => {
      const { data, error } = await supabase
        .from('ssot_context_fact_definitions')
        .select('*')
        .eq('schema_version', schemaVersion!)
        .order('fact_key');

      if (error) throw error;
      
      return (data || []).map(item => ({
        id: item.id,
        schema_version: item.schema_version,
        fact_key: item.fact_key,
        display_name: item.display_name,
        fact_type: item.fact_type,
        category: item.category,
        default_domains: item.default_domains || [],
        allowed_values: item.allowed_values as string[] | null,
        created_at: item.created_at,
      }));
    },
  });
}

// Fetch SSOT company data
export function useSSOTCompanyData(companyId: string | undefined, domain?: string) {
  return useQuery({
    queryKey: ['ssot-company-data', companyId, domain],
    enabled: !!companyId,
    queryFn: async (): Promise<SSOTCompanyDataField[]> => {
      let query = supabase
        .from('ssot_company_data')
        .select('*')
        .eq('company_id', companyId!);

      if (domain) {
        query = query.eq('domain', domain);
      }

      const { data, error } = await query.order('domain').order('field_key');

      if (error) throw error;
      
      return (data || []).map(item => ({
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
      }));
    },
  });
}

// Fetch SSOT context facts for a company
export function useSSOTContextFacts(companyId: string | undefined) {
  return useQuery({
    queryKey: ['ssot-context-facts', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<SSOTContextFact[]> => {
      const { data, error } = await supabase
        .from('ssot_context_facts')
        .select('*')
        .eq('company_id', companyId!)
        .order('fact_key');

      if (error) throw error;
      
      return (data || []).map(item => ({
        id: item.id,
        company_id: item.company_id,
        fact_key: item.fact_key,
        display_name: item.display_name,
        value: item.value,
        category: item.category,
        domains: item.domains || [],
        synced_at: item.synced_at,
      }));
    },
  });
}

// Group company data by domain
export function groupDataByDomain(data: SSOTCompanyDataField[]): Record<string, SSOTCompanyDataField[]> {
  return data.reduce((acc, field) => {
    if (!acc[field.domain]) {
      acc[field.domain] = [];
    }
    acc[field.domain].push(field);
    return acc;
  }, {} as Record<string, SSOTCompanyDataField[]>);
}

// Get domain score from company data
export function getDomainScore(data: SSOTCompanyDataField[], domain: string): number | null {
  const scoreField = data.find(
    f => f.domain === domain && f.field_key === 'domain_score'
  );
  return scoreField?.score ?? null;
}
