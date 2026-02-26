import { useQuery } from '@tanstack/react-query';
import { SSOTCompanyDataField, SSOTSchema, SSOTSchemaDomain } from './useSSOTData';
import { DatapointSetting } from './useDatapointSettings';

interface PublicReportDataResponse {
  companyData: SSOTCompanyDataField[];
  schema: SSOTSchema | null;
  datapointSettings: DatapointSetting[];
  deckShareToken: string | null;
}

export function usePublicReportData(token: string | null, enabled: boolean) {
  return useQuery<PublicReportDataResponse>({
    queryKey: ['public-report-data', token],
    enabled: enabled && !!token,
    queryFn: async () => {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const response = await fetch(
        `${supabaseUrl}/functions/v1/public-report-data?token=${encodeURIComponent(token!)}`
      );

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Failed to fetch public report data');
      }

      const data = await response.json();

      // Map companyData to match SSOTCompanyDataField shape
      const companyData: SSOTCompanyDataField[] = (data.companyData || []).map((item: any) => ({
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

      // Parse schema domains
      let schema: SSOTSchema | null = null;
      if (data.schema) {
        const rawDomains = data.schema.domains as SSOTSchemaDomain[];
        schema = {
          id: data.schema.id,
          version: data.schema.version,
          domains: rawDomains || [],
          created_at: data.schema.created_at,
        };
      }

      return {
        companyData,
        schema,
        datapointSettings: data.datapointSettings || [],
        deckShareToken: data.deckShareToken || null,
      };
    },
  });
}
