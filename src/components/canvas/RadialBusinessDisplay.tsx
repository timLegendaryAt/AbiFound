import { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { polarToCartesian } from './radialUtils';
import { useAuth } from '@/contexts/AuthContext';
import { usePublicView } from '@/contexts/PublicViewContext';
import { useSSOTSchema, useSSOTCompanyData, SSOTCompanyDataField } from '@/hooks/useSSOTData';
import { useDatapointSettings, isDomainEnabled, getDomainDisplayName, getDomainSortOrder } from '@/hooks/useDatapointSettings';
import { usePublicReportData } from '@/hooks/usePublicReportData';
import { supabase } from '@/integrations/supabase/client';
import { DomainLabel } from './DomainLabel';
import { DatapointDot } from './DatapointDot';
import { CenterContent } from './CenterContent';
import type { ZoomTrigger } from './ZoomTriggers';

// Configuration for the radial display
const CONFIG = {
  viewBoxSize: 1800,
  centerX: 900,
  centerY: 900,
  outerRadius: 550,
  innerRadius: 220,
};

// Extended L2 datapoint with computed primary score
interface L2DatapointWithPrimaryScore extends SSOTCompanyDataField {
  primaryScore: number | null;
  primaryScoreReasoning: string | null;
}

// Helper to get primary score for an L2 datapoint from its L3 drivers
function getPrimaryScore(
  l2: SSOTCompanyDataField,
  allData: SSOTCompanyDataField[]
): number | null {
  // Get L3 drivers for this L2 (field_key starts with l2.field_key + "_")
  const drivers = allData.filter(
    f => f.level === 'L3' &&
         f.domain === l2.domain &&
         f.field_key.startsWith(l2.field_key + '_')
  );

  // Priority 1: L3 explicitly marked as primary score
  const primaryScoreDriver = drivers.find(d => d.is_primary_score);
  if (primaryScoreDriver?.score != null) {
    return primaryScoreDriver.score;
  }

  // Priority 2: L3 with _score suffix, parse value
  const scoreFieldDriver = drivers.find(d =>
    d.field_key === l2.field_key + '_score'
  );
  if (scoreFieldDriver?.value != null) {
    const parsed = Number(scoreFieldDriver.value);
    if (!isNaN(parsed)) {
      return parsed;
    }
  }

  // Priority 3: L2's own score
  return l2.score;
}

// Helper to get primary score reasoning for an L2 datapoint from its L3 drivers
function getPrimaryScoreReasoning(
  l2: SSOTCompanyDataField,
  allData: SSOTCompanyDataField[]
): string | null {
  const drivers = allData.filter(
    f => f.level === 'L3' &&
         f.domain === l2.domain &&
         f.field_key.startsWith(l2.field_key + '_')
  );

  // Priority 1: L3 with _score_reasoning suffix
  const reasoningDriver = drivers.find(d =>
    d.field_key === l2.field_key + '_score_reasoning'
  );
  if (reasoningDriver?.value != null) {
    return String(reasoningDriver.value);
  }

  // Priority 2: L3 explicitly marked as primary description
  const primaryDescDriver = drivers.find(d => d.is_primary_description);
  if (primaryDescDriver?.value != null) {
    return String(primaryDescDriver.value);
  }

  // Priority 3: L2's own score_reasoning
  return l2.score_reasoning;
}

interface DomainWithDatapoints {
  domain: string;
  displayName: string;
  color?: string;
  l2Datapoints: L2DatapointWithPrimaryScore[];
  startAngle: number;
  endAngle: number;
}

interface RadialBusinessDisplayProps {
  showGuides?: boolean;
  canvasScale?: number;
  onRequestZoomOut?: (targetScale: number) => void;
  onRequestCenterOn?: (canvasX: number, canvasY: number) => void;
}

export function RadialBusinessDisplay({ showGuides = false, canvasScale = 0.5, onRequestZoomOut, onRequestCenterOn }: RadialBusinessDisplayProps) {
  const { isPublicView, companyId: publicCompanyId, token, companyName: publicCompanyName } = usePublicView();
  const { company } = useAuth();
  const effectiveCompanyId = isPublicView ? publicCompanyId : company?.id;

  // Authenticated data hooks (disabled in public view)
  const { data: schema, isLoading: schemaLoading } = useSSOTSchema();
  const { data: settings, isLoading: settingsLoading } = useDatapointSettings();
  const { data: companyData, isLoading: dataLoading } = useSSOTCompanyData(isPublicView ? undefined : effectiveCompanyId);

  // Public data hook (enabled only in public view)
  const { data: publicData, isLoading: publicDataLoading } = usePublicReportData(token, isPublicView);

  // Resolve data sources: prefer public data when in public view
  const resolvedSchema = isPublicView ? publicData?.schema : schema;
  const resolvedSettings = isPublicView ? publicData?.datapointSettings : settings;
  const resolvedCompanyData = isPublicView ? publicData?.companyData : companyData;
  const resolvedCompanyName = isPublicView ? publicCompanyName : company?.name;
  // Shared ref map for dot elements + focus detection
  const dotRefsMap = useRef<Map<string, SVGCircleElement>>(new Map());
  const [focusedFieldKey, setFocusedFieldKey] = useState<string | null>(null);

  const onRegisterDotRef = useCallback((fieldKey: string, el: SVGCircleElement | null) => {
    if (el) {
      dotRefsMap.current.set(fieldKey, el);
    } else {
      dotRefsMap.current.delete(fieldKey);
    }
  }, []);

  // Load zoom trigger settings
  const [zoomTriggers, setZoomTriggers] = useState<ZoomTrigger[]>([]);
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'canvas_zoom_triggers')
        .maybeSingle();
      if (data?.value) {
        try {
          const parsed = JSON.parse(data.value);
          setZoomTriggers(parsed.triggers || []);
        } catch { /* use defaults */ }
      }
    })();
  }, []);

  // Get the L2 automagic expand trigger threshold
  const l2ExpandTrigger = zoomTriggers.find(t => t.id === 'l2_automagic_expand');
  const zoomThreshold = l2ExpandTrigger
    ? (l2ExpandTrigger.enabled ? (l2ExpandTrigger.zoomPercent / 100) : null)
    : 5.5;

  // Compute fade-start for focus detection gating
  const automagicFadeStart = l2ExpandTrigger
    ? (l2ExpandTrigger.enabled ? (l2ExpandTrigger.fadeStartPercent ?? l2ExpandTrigger.zoomPercent) / 100 : null)
    : 5.0;

  // New progressive reveal thresholds
  const getThreshold = (id: string, fallback: number) => {
    const t = zoomTriggers.find(tr => tr.id === id);
    return t ? (t.enabled ? t.zoomPercent / 100 : null) : fallback;
  };
  const getFadeStart = (id: string, fallback: number) => {
    const t = zoomTriggers.find(tr => tr.id === id);
    return t ? (t.enabled ? (t.fadeStartPercent ?? t.zoomPercent) / 100 : null) : fallback;
  };
  const showNameThreshold = getThreshold('l2_show_name', 4.0);
  const showScoreThreshold = getThreshold('l2_show_score', 4.6);
  const showNameFadeStart = getFadeStart('l2_show_name', 3.5);
  const showScoreFadeStart = getFadeStart('l2_show_score', 4.1);
  const getFontSize = (id: string, fallback: number) => {
    const t = zoomTriggers.find(tr => tr.id === id);
    return t?.fontSize ?? fallback;
  };
  const nameFontSize = getFontSize('l2_show_name', 12);
  const scoreFontSize = getFontSize('l2_show_score', 7);
  

  // Focus detection: find dot closest to viewport center when zoomed in
  useEffect(() => {
    const focusStartThreshold = automagicFadeStart ?? zoomThreshold;
    if (focusStartThreshold == null || canvasScale < focusStartThreshold) {
      if (focusedFieldKey !== null) setFocusedFieldKey(null);
      return;
    }

    let rafId: number;
    let lastKey: string | null = null;

    const detect = () => {
      const vcx = window.innerWidth / 2;
      const vcy = window.innerHeight / 2;
      let closest: string | null = null;
      let minDist = Infinity;

      dotRefsMap.current.forEach((el, key) => {
        const rect = el.getBoundingClientRect();
        const dx = rect.x + rect.width / 2 - vcx;
        const dy = rect.y + rect.height / 2 - vcy;
        const dist = dx * dx + dy * dy;
        if (dist < minDist) {
          minDist = dist;
          closest = key;
        }
      });

      if (closest !== lastKey) {
        lastKey = closest;
        setFocusedFieldKey(closest);
      }
      rafId = requestAnimationFrame(detect);
    };

    rafId = requestAnimationFrame(detect);
    return () => cancelAnimationFrame(rafId);
  }, [canvasScale, zoomThreshold, automagicFadeStart]);

  // Build enabled domains with their L2 datapoints (with computed primary scores), sorted by sort_order
  const enabledDomains = useMemo(() => {
    if (!resolvedSchema || !resolvedSettings) return [];

    const domains: { domain: string; displayName: string; color?: string; sortOrder: number; l2Datapoints: L2DatapointWithPrimaryScore[] }[] = [];

    resolvedSchema.domains.forEach(schemaDomain => {
      if (!isDomainEnabled(resolvedSettings, schemaDomain.domain)) return;

      const l2Datapoints = (resolvedCompanyData?.filter(
        field => field.domain === schemaDomain.domain && field.level === 'L2'
      ) || []).map(l2 => ({
        ...l2,
        primaryScore: getPrimaryScore(l2, resolvedCompanyData || []),
      })).map(l2 => ({
        ...l2,
        primaryScoreReasoning: getPrimaryScoreReasoning(l2, resolvedCompanyData || []),
      })).filter(l2 => l2.primaryScore != null || l2.score != null);

      domains.push({
        domain: schemaDomain.domain,
        displayName: getDomainDisplayName(resolvedSettings, schemaDomain.domain, schemaDomain.display_name),
        color: schemaDomain.color,
        sortOrder: getDomainSortOrder(resolvedSettings, schemaDomain.domain),
        l2Datapoints,
      });
    });

    return domains.sort((a, b) => a.sortOrder - b.sortOrder);
  }, [resolvedSchema, resolvedSettings, resolvedCompanyData]);

  // Calculate section angles for each domain
  const domainSections = useMemo((): DomainWithDatapoints[] => {
    if (enabledDomains.length === 0) return [];

    const anglePerSection = 360 / enabledDomains.length;

    return enabledDomains.map((domain, index) => ({
      ...domain,
      startAngle: index * anglePerSection,
      endAngle: (index + 1) * anglePerSection,
    }));
  }, [enabledDomains]);

  // Build a map of field_key → canvas coordinates for auto-centering
  const dotCanvasPositions = useMemo(() => {
    const map = new Map<string, { canvasX: number; canvasY: number }>();
    // SVG viewBox is 1800x1800, placed at canvas center (5000,5000) via translate(-50%,-50%)
    // So SVG origin (0,0) maps to canvas (5000 - 900, 5000 - 900) = (4100, 4100)
    const SVG_TO_CANVAS_OFFSET = 5000 - CONFIG.viewBoxSize / 2;

    domainSections.forEach(section => {
      const sectionWidth = section.endAngle - section.startAngle;
      const angleStep = sectionWidth / (section.l2Datapoints.length + 1);

      section.l2Datapoints.forEach((dp, dpIndex) => {
        const angle = section.startAngle + angleStep * (dpIndex + 1);
        const score = dp.primaryScore ?? dp.score ?? 5;
        const scorePercent = Math.max(0, Math.min(10, score)) / 10;
        const radius = CONFIG.innerRadius + (CONFIG.outerRadius - CONFIG.innerRadius) * scorePercent;
        const { x, y } = polarToCartesian(CONFIG.centerX, CONFIG.centerY, radius, angle);
        map.set(dp.field_key, {
          canvasX: SVG_TO_CANVAS_OFFSET + x,
          canvasY: SVG_TO_CANVAS_OFFSET + y,
        });
      });
    });
    return map;
  }, [domainSections]);

  // Auto-center on focused datapoint when it enters the fade range
  const lastCenteredKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const fadeStart = automagicFadeStart ?? zoomThreshold;
    if (fadeStart == null || canvasScale < fadeStart) {
      lastCenteredKeyRef.current = null;
      return;
    }
    if (!focusedFieldKey || focusedFieldKey === lastCenteredKeyRef.current) return;
    const pos = dotCanvasPositions.get(focusedFieldKey);
    if (pos && onRequestCenterOn) {
      lastCenteredKeyRef.current = focusedFieldKey;
      onRequestCenterOn(pos.canvasX, pos.canvasY);
    }
  }, [focusedFieldKey, canvasScale, automagicFadeStart, zoomThreshold, dotCanvasPositions, onRequestCenterOn]);

  const isLoading = isPublicView ? publicDataLoading : (schemaLoading || settingsLoading || dataLoading);

  // Loading state
  if (isLoading) {
    return (
      <div 
        className="absolute flex items-center justify-center"
        style={{
          left: -CONFIG.outerRadius,
          top: -CONFIG.outerRadius,
          width: CONFIG.outerRadius * 2,
          height: CONFIG.outerRadius * 2,
        }}
      >
        <div className="text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  // Empty state - no enabled domains or no data
  if (domainSections.length === 0) {
    return (
      <div 
        className="absolute flex flex-col items-center justify-center gap-2"
        style={{
          left: -200,
          top: -50,
          width: 400,
          height: 100,
        }}
      >
        <div className="text-muted-foreground text-sm">No data to display</div>
        <div className="text-muted-foreground/60 text-xs">
          Enable domains in Datapoint Management or add SSOT data
        </div>
      </div>
    );
  }

  // Calculate medium radius for score 5 position
  const mediumRadius = CONFIG.innerRadius + (CONFIG.outerRadius - CONFIG.innerRadius) * 0.5;

  return (
    <svg
      viewBox={`0 0 ${CONFIG.viewBoxSize} ${CONFIG.viewBoxSize}`}
      className="absolute overflow-visible"
      style={{
        left: -CONFIG.viewBoxSize / 2,
        top: -CONFIG.viewBoxSize / 2,
        width: CONFIG.viewBoxSize,
        height: CONFIG.viewBoxSize,
      }}
    >
      {/* Scoring zone circles and labels - only visible when legend is open */}
      {showGuides && (
        <>
          {/* Outer circle (score 10 - Low Risk) */}
          <circle
            cx={CONFIG.centerX}
            cy={CONFIG.centerY}
            r={CONFIG.outerRadius}
            fill="none"
            className="stroke-border"
            strokeWidth={1}
            strokeOpacity={0.8}
          />
          
          {/* Medium circle (score 5 - dotted) */}
          <circle
            cx={CONFIG.centerX}
            cy={CONFIG.centerY}
            r={mediumRadius}
            fill="none"
            className="stroke-border"
            strokeWidth={1}
            strokeOpacity={0.8}
            strokeDasharray="8 4"
          />
          
          {/* Inner circle (score 0 - High Risk) */}
          <circle
            cx={CONFIG.centerX}
            cy={CONFIG.centerY}
            r={CONFIG.innerRadius}
            fill="none"
            className="stroke-border"
            strokeWidth={1}
            strokeOpacity={0.8}
          />
          
          {/* "Low Risk" label near outer edge (bottom) */}
          <text
            x={CONFIG.centerX}
            y={CONFIG.centerY + CONFIG.outerRadius + 20}
            textAnchor="middle"
            className="fill-muted-foreground text-xs"
            style={{ fontSize: '12px' }}
          >
            Low Risk
          </text>
          
          {/* "High Risk" label near inner edge (bottom) */}
          <text
            x={CONFIG.centerX}
            y={CONFIG.centerY + CONFIG.innerRadius - 8}
            textAnchor="middle"
            className="fill-muted-foreground text-xs"
            style={{ fontSize: '12px' }}
          >
            High Risk
          </text>
        </>
      )}

      {/* L2 Datapoint dots */}
      {domainSections.flatMap(section =>
        section.l2Datapoints.map((dp, dpIndex) => (
          <DatapointDot
            key={dp.id}
            datapoint={dp}
            allCompanyData={resolvedCompanyData || []}
            sectionStartAngle={section.startAngle}
            sectionEndAngle={section.endAngle}
            innerRadius={CONFIG.innerRadius}
            outerRadius={CONFIG.outerRadius}
            datapointIndex={dpIndex}
            totalInSection={section.l2Datapoints.length}
            centerX={CONFIG.centerX}
            centerY={CONFIG.centerY}
            canvasScale={canvasScale}
            zoomThreshold={zoomThreshold}
            focusedFieldKey={focusedFieldKey}
            onRegisterRef={onRegisterDotRef}
            showNameThreshold={showNameThreshold}
            showScoreThreshold={showScoreThreshold}
            showNameFadeStart={showNameFadeStart}
            showScoreFadeStart={showScoreFadeStart}
            nameFontSize={nameFontSize}
            scoreFontSize={scoreFontSize}
            automagicFadeStart={l2ExpandTrigger ? (l2ExpandTrigger.enabled ? l2ExpandTrigger.fadeStartPercent / 100 : null) : 5.0}
            automagicThreshold={zoomThreshold}
            onRequestZoomOut={onRequestZoomOut}
          />
        ))
      )}

      {/* Domain labels on outer edge */}
      {domainSections.map(section => (
        <DomainLabel
          key={`label-${section.domain}`}
          displayName={section.displayName}
          startAngle={section.startAngle}
          endAngle={section.endAngle}
          outerRadius={CONFIG.outerRadius}
          centerX={CONFIG.centerX}
          centerY={CONFIG.centerY}
        />
      ))}

      {/* Center company name */}
      <CenterContent
        companyName={resolvedCompanyName}
        centerX={CONFIG.centerX}
        centerY={CONFIG.centerY}
      />
    </svg>
  );
}
