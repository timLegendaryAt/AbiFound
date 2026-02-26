// Utility functions for SSOT report display
// This file can be deleted when removing the Temp page

import type { SSOTCompanyDataField, SSOTSchemaDomain } from '@/hooks/useSSOTData';
import type { DatapointSetting } from '@/hooks/useDatapointSettings';
import { isL2Enabled, getL2SortOrder, getDomainDisplayName } from '@/hooks/useDatapointSettings';
import type { Json } from '@/integrations/supabase/types';

/**
 * L2 datapoint with bundled L3 drivers
 */
export interface L2DatapointWithDrivers {
  id: string;
  field_key: string;
  display_name: string | null;
  score: number | null;
  score_reasoning: string | null;
  value: Json;
  confidence: number | null;
  drivers: SSOTCompanyDataField[];
  contextFacts: SSOTCompanyDataField[];  // Related L1C facts matched by prefix
  // Derived from primary L3 fields when available
  primaryScore: number | null;
  primaryScoreReasoning: string | null;  // Score reasoning from primary score source
  primaryDescription: string | null;
}

/**
 * Domain section with L2 datapoints
 */
export interface DomainSectionData {
  domain: string;
  displayName: string;
  description?: string;
  color?: string;
  l2Datapoints: L2DatapointWithDrivers[];
  domainScore: number | null;
  domainScoreDescription: string | null;
  domainContextFacts: SSOTCompanyDataField[];
}

/**
 * Legacy domain section with fields (kept for backwards compatibility)
 */
export interface SSOTDomainSection {
  domain: string;
  displayName: string;
  description?: string;
  color?: string;
  iconName?: string;
  fields: SSOTCompanyDataField[];
}

/**
 * Extract L1C context facts from data
 */
export function extractContextFacts(
  data: SSOTCompanyDataField[]
): SSOTCompanyDataField[] {
  return data.filter(f => f.level === 'L1C');
}

/**
 * Get L2 datapoints with their L3 drivers bundled
 */
export function getL2WithDrivers(
  fields: SSOTCompanyDataField[],
  allData?: SSOTCompanyDataField[],
  domain?: string,
  settings?: DatapointSetting[]
): L2DatapointWithDrivers[] {
  let l2Fields = fields.filter(f => f.level === 'L2');
  
  // Filter out disabled L2 fields when settings are provided
  if (settings && domain) {
    l2Fields = l2Fields.filter(l2 => isL2Enabled(settings, domain, l2.field_key));
  }
  
  const l3Fields = fields.filter(f => f.level === 'L3');
  // Use allData if provided, otherwise fall back to fields
  const l1cFields = (allData || fields).filter(f => f.level === 'L1C');
  
  return l2Fields
    .map(l2 => {
      const drivers = l3Fields.filter(l3 => 
        l3.field_key.startsWith(l2.field_key + '_')
      );
      
      // Match L1C context facts by same prefix rule
      const contextFacts = l1cFields.filter(l1c => 
        l1c.field_key.startsWith(l2.field_key + '_')
      );
      
      // Find primary score driver: explicit flag OR _score suffix convention
      const primaryScoreDriver = drivers.find(d => d.is_primary_score);
      const scoreFieldDriver = drivers.find(d => 
        d.field_key === l2.field_key + '_score'
      );
      
      // Find primary description driver: explicit flag OR _summary suffix convention
      const primaryDescDriver = drivers.find(d => d.is_primary_description);
      const summaryFieldDriver = drivers.find(d => 
        d.field_key === l2.field_key + '_summary'
      );
      
      // Find dedicated score reasoning L3 driver (value holds the reasoning text)
      const scoreReasoningDriver = drivers.find(d =>
        d.field_key === l2.field_key + '_score_reasoning'
      );
      
      // Determine primary score with fallback chain
      let primaryScore: number | null = null;
      let primaryScoreReasoning: string | null = null;
      
      if (primaryScoreDriver?.score != null) {
        primaryScore = primaryScoreDriver.score;
      } else if (scoreFieldDriver?.value != null) {
        const parsed = Number(scoreFieldDriver.value);
        if (!isNaN(parsed)) {
          primaryScore = parsed;
        }
      } else if (l2.score != null) {
        primaryScore = l2.score;
      }
      
      // Resolve reasoning: prefer dedicated _score_reasoning driver's value
      primaryScoreReasoning = scoreReasoningDriver?.value
        ? String(scoreReasoningDriver.value)
        : (primaryScoreDriver?.score_reasoning ?? scoreFieldDriver?.score_reasoning ?? l2.score_reasoning ?? null);
      
      // Determine primary description with fallback chain
      let primaryDescription: string | null = null;
      if (primaryDescDriver) {
        primaryDescription = String(primaryDescDriver.value);
      } else if (summaryFieldDriver?.value != null) {
        primaryDescription = String(summaryFieldDriver.value);
      }
      
      return {
        id: l2.id,
        field_key: l2.field_key,
        display_name: l2.display_name,
        score: l2.score,
        score_reasoning: l2.score_reasoning,
        value: l2.value,
        confidence: l2.confidence,
        drivers,
        contextFacts,
        primaryScore,
        primaryScoreReasoning,
        primaryDescription,
      };
    })
    .sort((a, b) => {
      // Use admin sort order when settings are provided, otherwise alphabetical
      if (settings && domain) {
        return getL2SortOrder(settings, domain, a.field_key) - getL2SortOrder(settings, domain, b.field_key);
      }
      return a.field_key.localeCompare(b.field_key);
    });
}

/**
 * Calculate the average score for a domain from its L2 datapoints
 */
export function calculateDomainAverageScore(
  l2Datapoints: L2DatapointWithDrivers[]
): number | null {
  const scoredDatapoints = l2Datapoints.filter(dp => dp.primaryScore !== null);
  if (scoredDatapoints.length === 0) return null;
  
  const sum = scoredDatapoints.reduce((acc, dp) => acc + (dp.primaryScore ?? 0), 0);
  return Math.round((sum / scoredDatapoints.length) * 10) / 10;
}

/**
 * Group fields by domain (excluding L1C)
 */
export function groupDataByDomain(
  data: SSOTCompanyDataField[]
): Record<string, SSOTCompanyDataField[]> {
  const grouped: Record<string, SSOTCompanyDataField[]> = {};
  
  data.forEach((field) => {
    if (field.level === 'L1C') return; // Skip context facts
    if (!grouped[field.domain]) {
      grouped[field.domain] = [];
    }
    grouped[field.domain].push(field);
  });

  return grouped;
}

/**
 * Build domain sections with L2+L3 bundling
 */
/**
 * Extract L1 domain-level score and description
 */
export function getDomainL1Data(
  allData: SSOTCompanyDataField[],
  domain: string
): { score: number | null; description: string | null } {
  const l1Fields = allData.filter(f => f.level === 'L1' && f.domain === domain);
  
  const scoreField = l1Fields.find(f => f.field_key === 'domain_score' || f.field_key.endsWith('_domain_score'));
  const descField = l1Fields.find(f =>
    f.field_key === 'domain_score_description' ||
    f.field_key === 'domain_score_reasoning' ||
    f.field_key.endsWith('_domain_score_description') ||
    f.field_key.endsWith('_domain_score_reasoning')
  );

  let score: number | null = null;
  if (scoreField?.score != null) {
    score = scoreField.score;
  } else if (scoreField?.value != null) {
    const parsed = Number(scoreField.value);
    if (!isNaN(parsed)) score = parsed;
  }

  const description = descField?.value ? String(descField.value) : null;
  return { score, description };
}

/**
 * Get L1C context facts scoped to a specific domain
 */
export function getDomainContextFacts(
  allData: SSOTCompanyDataField[],
  domain: string
): SSOTCompanyDataField[] {
  return allData.filter(f => f.level === 'L1C' && f.domain === domain);
}

/**
 * Build domain sections with L2+L3 bundling
 */
export function buildDomainSections(
  data: SSOTCompanyDataField[],
  schemaDomains: SSOTSchemaDomain[],
  datapointSettings?: DatapointSetting[]
): DomainSectionData[] {
  const grouped = groupDataByDomain(data);
  
  return Object.entries(grouped)
    .map(([domain, fields]) => {
      const schemaDomain = schemaDomains.find(d => d.domain === domain);
      const fallbackName = schemaDomain?.display_name || domain;
      const l1Data = getDomainL1Data(data, domain);
      const domainContextFacts = getDomainContextFacts(data, domain);
      return {
        domain,
        displayName: datapointSettings
          ? getDomainDisplayName(datapointSettings, domain, fallbackName)
          : fallbackName,
        description: schemaDomain?.description,
        color: schemaDomain?.color,
        l2Datapoints: getL2WithDrivers(fields, data, domain, datapointSettings),
        domainScore: l1Data.score,
        domainScoreDescription: l1Data.description,
        domainContextFacts,
      };
    })
    .filter(section => section.l2Datapoints.length > 0)
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

/**
 * Formats a date string for display
 */
export function formatSyncDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Gets most recent sync time from a list of fields
 */
export function getMostRecentSync(fields: SSOTCompanyDataField[]): string | null {
  if (fields.length === 0) return null;
  
  const mostRecent = fields.reduce((latest, field) => {
    return new Date(field.synced_at) > new Date(latest.synced_at) ? field : latest;
  });
  
  return formatSyncDate(mostRecent.synced_at);
}

/**
 * Formats field key to readable label
 */
export function formatFieldLabel(fieldKey: string, displayName: string | null): string {
  if (displayName) return displayName;
  
  // Convert snake_case to Title Case
  return fieldKey
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Extract research_data from L3 drivers for a given L2 field
 */
export function getResearchData(
  l2FieldKey: string,
  drivers: SSOTCompanyDataField[]
): Json | null {
  const researchDriver = drivers.find(d => 
    d.field_key === `${l2FieldKey}_research_data`
  );
  return researchDriver?.value ?? null;
}

/**
 * Build the combined data object for an L2 datapoint's AutoMagic rendering.
 * Prioritizes structured arrays, then flat key-value objects, then raw value.
 */
export function buildL2CombinedData(
  fieldKey: string,
  value: unknown,
  drivers: { field_key: string; value: unknown }[]
): unknown {
  // Collect all array drivers (both structured object arrays and string arrays)
  const structuredArrayDrivers = drivers.filter(d =>
    Array.isArray(d.value) && d.value.length > 0 && typeof d.value[0] === 'object'
  );
  const stringArrayDrivers = drivers.filter(d =>
    Array.isArray(d.value) && d.value.length > 0 && typeof d.value[0] === 'string'
  );

  // If we have any array drivers, build a combined object with all of them
  if (structuredArrayDrivers.length > 0 || stringArrayDrivers.length > 0) {
    const combined: Record<string, unknown> = {};
    for (const d of drivers) {
      const shortKey = d.field_key.replace(fieldKey + '_', '');
      combined[shortKey] = d.value;
    }
    if (value) combined.overview = value;
    return combined;
  }

  if (drivers.length === 0) {
    return value;
  }

  // For non-array drivers, build a flat key-value object
  const flat: Record<string, unknown> = {};
  if (value) flat.overview = value;
  for (const d of drivers) {
    const shortKey = d.field_key.replace(fieldKey + '_', '');
    flat[shortKey] = d.value;
  }
  return flat;
}
