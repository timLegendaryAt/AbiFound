// Main SSOT report display orchestrator
// This file can be deleted when removing the Temp page

import { useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useAuth } from '@/contexts/AuthContext';
import { usePublicView } from '@/contexts/PublicViewContext';
import { useSSOTCompanyData, useSSOTSchema } from '@/hooks/useSSOTData';
import { useDatapointSettings, isDomainEnabled, getDomainSortOrder, getDomainDisplayName } from '@/hooks/useDatapointSettings';
import { usePublicReportData } from '@/hooks/usePublicReportData';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { ContextFactsSection } from './ContextFactsSection';
import { DomainSection } from './DomainSection';
import { OverallRadarChart } from './OverallRadarChart';
import { OverviewSection } from './OverviewSection';
import { ReportDomainSidebar } from './ReportDomainSidebar';
import { extractContextFacts, buildDomainSections, getMostRecentSync, calculateDomainAverageScore } from './reportHelpers';

import { HighsLowsSection } from './HighsLowsSection';
export function ReportDisplay() {
  const {
    company,
    isImpersonating
  } = useAuth();
  const publicView = usePublicView();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const effectiveCompanyName = publicView.isPublicView ? publicView.companyName : company?.name || 'Company';

  // Authenticated data hooks (disabled when public)
  const effectiveCompanyId = publicView.isPublicView ? undefined : company?.id;
  const {
    data: authCompanyData,
    isLoading: authDataLoading,
    error: authDataError,
    refetch: refetchData
  } = useSSOTCompanyData(effectiveCompanyId);
  const {
    data: authSchema,
    isLoading: authSchemaLoading
  } = useSSOTSchema();
  const {
    data: authSettings,
    isLoading: authSettingsLoading
  } = useDatapointSettings();

  // Public data hook (only enabled when public view)
  const {
    data: publicData,
    isLoading: publicLoading,
    error: publicError
  } = usePublicReportData(token, publicView.isPublicView);

  // Fetch active deck share token for authenticated views
  const {
    data: authDeckToken
  } = useQuery({
    queryKey: ['deck-share-token', company?.id],
    queryFn: async () => {
      const {
        data
      } = await supabase.from('share_links').select('token').eq('company_id', company!.id).eq('page_type', 'deck').eq('is_active', true).limit(1).maybeSingle();
      return data?.token || null;
    },
    enabled: !publicView.isPublicView && !!company?.id
  });
  const deckShareToken = publicView.isPublicView ? publicData?.deckShareToken ?? null : authDeckToken ?? null;

  // Resolve data from either source
  const companyData = publicView.isPublicView ? publicData?.companyData : authCompanyData;
  const schema = publicView.isPublicView ? publicData?.schema : authSchema;
  const datapointSettings = publicView.isPublicView ? publicData?.datapointSettings : authSettings;
  const dataError = publicView.isPublicView ? publicError : authDataError;
  const isLoading = publicView.isPublicView ? publicLoading : authDataLoading || authSchemaLoading || authSettingsLoading;


  // Extract only truly global L1C context facts (not matched to any L2 and not domain-scoped)
  const contextFacts = useMemo(() => {
    if (!companyData) return [];
    const allContextFacts = extractContextFacts(companyData);
    const l2FieldKeys = companyData.filter(f => f.level === 'L2').map(f => f.field_key);

    // Get all domains that have data
    const domainsWithData = new Set(companyData.map(f => f.domain));

    // Filter out L1C facts that belong to an L2 datapoint OR belong to a specific domain
    return allContextFacts.filter(fact => {
      const matchesL2 = l2FieldKeys.some(l2Key => fact.field_key.startsWith(l2Key + '_'));
      const belongsToDomain = domainsWithData.has(fact.domain);
      return !matchesL2 && !belongsToDomain;
    });
  }, [companyData]);

  // Build domain sections from company data
  const dataDomainSections = useMemo(() => {
    if (!companyData || companyData.length === 0) return [];
    const domains = schema?.domains || [];
    return buildDomainSections(companyData, domains, datapointSettings || undefined);
  }, [companyData, schema, datapointSettings]);

  // Build all enabled domains from schema (always show headers even without data)
  const allEnabledDomains = useMemo(() => {
    if (!schema?.domains) return [];
    const settings = datapointSettings || [];
    return schema.domains.filter(d => isDomainEnabled(settings, d.domain)).sort((a, b) => {
      const aOrder = getDomainSortOrder(settings, a.domain);
      const bOrder = getDomainSortOrder(settings, b.domain);
      return aOrder - bOrder;
    }).map(d => {
      const adminName = getDomainDisplayName(settings, d.domain, d.display_name || d.domain);
      const matchedSection = dataDomainSections.find(s => s.domain === d.domain);
      return {
        domain: d.domain,
        displayName: adminName,
        section: matchedSection ? {
          ...matchedSection,
          displayName: adminName
        } : {
          domain: d.domain,
          displayName: adminName,
          l2Datapoints: [],
          domainScore: null,
          domainScoreDescription: null,
          domainContextFacts: []
        }
      };
    });
  }, [schema, datapointSettings, dataDomainSections]);

  // Get the most recent sync time
  const lastSyncTime = useMemo(() => {
    if (!companyData || companyData.length === 0) return null;
    return getMostRecentSync(companyData);
  }, [companyData]);
  if (dataError) {
    return <div className="text-center py-12">
        <p className="text-destructive mb-4">Failed to load report data</p>
        <Button onClick={() => refetchData()} variant="outline">
          Try again
        </Button>
      </div>;
  }
  return <TooltipProvider>
      <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 h-[calc(100vh-128px)] overflow-y-auto">
        <div className="flex gap-0 relative">
        {/* Sticky Domain Sidebar */}
        {!isLoading && allEnabledDomains.length > 0 && <ReportDomainSidebar domains={allEnabledDomains.map(d => ({
          domain: d.domain,
          displayName: d.displayName
        }))} settings={datapointSettings || []} />}

        {/* Main Content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div>
            <h1 className="text-5xl font-bold text-foreground tracking-tight break-words sm:text-8xl">
              {effectiveCompanyName}
            </h1>
          </div>

          {/* Content */}
          {isLoading ? <div className="space-y-4 mt-6">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-48 w-full" />
            </div> : allEnabledDomains.length === 0 && contextFacts.length === 0 ? <div className="text-center py-16 border border-dashed rounded-lg mt-6">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">
                No SSOT data yet
              </h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Analysis data will appear here once it's been synced from the platform. 
                Check back soon or click refresh to check for updates.
              </p>
            </div> : <div>
              {/* Context Facts Section */}
              {contextFacts.length > 0 && <ContextFactsSection facts={contextFacts} />}

              {/* Overview domain rendered as snapshot grid */}
              {(() => {
              const overview = allEnabledDomains.find(d => d.domain === 'overview');
              return overview && companyData ? <OverviewSection companyData={companyData} displayName={overview.displayName} id={`domain-${overview.domain}`} deckShareToken={deckShareToken} /> : null;
            })()}

              <div className="space-y-6 mt-6">
              {/* Overall Domain Scores Radar Chart */}
              {(() => {
                const scoredDomains = allEnabledDomains.filter(d => d.domain !== 'overview').map(d => ({
                  domain: d.domain,
                  displayName: d.displayName,
                  score: d.section.domainScore ?? calculateDomainAverageScore(d.section.l2Datapoints) ?? 0,
                  description: d.section.domainScoreDescription || null
                }));
                return scoredDomains.length >= 3 ? <OverallRadarChart domains={scoredDomains} /> : null;
              })()}

              {/* Highs & Lows editorial section */}
              {companyData && <HighsLowsSection companyData={companyData} />}
              
              {/* Domain Sections - skip overview */}
              {allEnabledDomains.filter(d => d.domain !== 'overview').map((d, index) => <DomainSection key={d.domain} section={d.section} defaultOpen={index < 2} id={`domain-${d.domain}`} />)}
              </div>
            </div>}
        </div>
        </div>
      </div>
    </TooltipProvider>;
}