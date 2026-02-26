import { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { polarToCartesian, getScoreColor } from './radialUtils';
import { SSOTCompanyDataField } from '@/hooks/useSSOTData';
import { buildL2CombinedData } from '@/components/temp/reportHelpers';
import { useCommittedDesign } from '@/hooks/useCommittedDesigns';
import { useDefaultPreset } from '@/hooks/useDefaultPreset';
import { AutoMagicRenderer } from '@/components/automagic/AutoMagicRenderer';
import { FileSearch, Send, MessageSquare, Lightbulb, X } from 'lucide-react';
import { ScoreGauge } from '@/components/temp/ScoreGauge';

interface DatapointDotProps {
  datapoint: SSOTCompanyDataField & {primaryScore?: number | null;primaryScoreReasoning?: string | null;};
  allCompanyData: SSOTCompanyDataField[];
  sectionStartAngle: number;
  sectionEndAngle: number;
  innerRadius: number;
  outerRadius: number;
  datapointIndex: number;
  totalInSection: number;
  centerX: number;
  centerY: number;
  canvasScale?: number;
  zoomThreshold?: number | null;
  focusedFieldKey?: string | null;
  onRegisterRef?: (fieldKey: string, el: SVGCircleElement | null) => void;
  showNameThreshold?: number | null;
  showScoreThreshold?: number | null;
  showNameFadeStart?: number | null;
  showScoreFadeStart?: number | null;
  nameFontSize?: number;
  scoreFontSize?: number;
  automagicFadeStart?: number | null;
  automagicThreshold?: number | null;
  onRequestZoomOut?: (targetScale: number) => void;
}

// Screen-pixel dimensions for the popup card
const SCREEN_CARD_WIDTH = 900;
const SCREEN_CARD_HEIGHT = 600;

const TABS = [
{ key: 'overview', label: 'Overview' },
{ key: 'sourceData', label: 'Source Data' },
{ key: 'solutions', label: 'Solutions' }] as
const;

export function DatapointDot({
  datapoint,
  allCompanyData,
  sectionStartAngle,
  sectionEndAngle,
  innerRadius,
  outerRadius,
  datapointIndex,
  totalInSection,
  centerX,
  centerY,
  canvasScale = 0.5,
  zoomThreshold,
  focusedFieldKey,
  onRegisterRef,
  showNameThreshold,
  showScoreThreshold,
  showNameFadeStart,
  showScoreFadeStart,
  nameFontSize = 9,
  scoreFontSize = 7,
  automagicFadeStart,
  automagicThreshold,
  onRequestZoomOut
}: DatapointDotProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const circleRef = useRef<SVGCircleElement>(null);
  const [screenPos, setScreenPos] = useState<{x: number;y: number;r: number;} | null>(null);
  const [gaugeAnimated, setGaugeAnimated] = useState(false);

  const isZoomedIn = zoomThreshold != null && canvasScale >= (automagicFadeStart ?? zoomThreshold);
  const isFocused = focusedFieldKey === datapoint.field_key;

  // Sticky focus: once focused, stay focused for a grace period to prevent flicker during zoom-out
  const [stickyFocused, setStickyFocused] = useState(false);
  const stickyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isFocused) {
      if (stickyTimerRef.current) {
        clearTimeout(stickyTimerRef.current);
        stickyTimerRef.current = null;
      }
      setStickyFocused(true);
    } else if (stickyFocused) {
      stickyTimerRef.current = setTimeout(() => {
        setStickyFocused(false);
        stickyTimerRef.current = null;
      }, 200);
    }
    return () => {
      if (stickyTimerRef.current) clearTimeout(stickyTimerRef.current);
    };
  }, [isFocused]);

  const showAutoMagic = isZoomedIn && (isFocused || stickyFocused);
  // Progressive reveal with opacity fade-in
  const computeOpacity = (fadeStart: number | null | undefined, threshold: number | null | undefined) => {
    if (showAutoMagic || threshold == null) return 0;
    const fs = fadeStart ?? threshold;
    if (canvasScale < fs) return 0;
    if (canvasScale >= threshold) return 1;
    return Math.max(0, Math.min(1, (canvasScale - fs) / (threshold - fs)));
  };
  const nameOpacity = (() => {
    if (showNameThreshold == null) return 0;
    const fs = showNameFadeStart ?? showNameThreshold;
    if (canvasScale < fs) return 0;
    if (canvasScale >= showNameThreshold) return 1;
    return Math.max(0, Math.min(1, (canvasScale - fs) / (showNameThreshold - fs)));
  })();
  const scoreOpacity = computeOpacity(showScoreFadeStart, showScoreThreshold);
  const showName = nameOpacity > 0;
  const showScore = scoreOpacity > 0;

  // Pull-to-center interpolation factor (uses automagic zoom trigger settings)
  const pullStart = automagicFadeStart ?? 5.0;
  const pullEnd = automagicThreshold ?? 5.5;
  const pullT = Math.min(Math.max((canvasScale - pullStart) / (pullEnd - pullStart), 0), 1);

  // Animate gauge when card is mostly visible
  useEffect(() => {
    if (pullT > 0.5 && (isFocused || stickyFocused)) {
      const timer = setTimeout(() => setGaugeAnimated(true), 50);
      return () => clearTimeout(timer);
    } else {
      setGaugeAnimated(false);
    }
  }, [pullT > 0.5, isFocused, stickyFocused]);

  const { defaultPreset } = useDefaultPreset();

  // Build combined data from L3 drivers (same logic as report page)
  const drivers = useMemo(() => {
    return allCompanyData.filter(f =>
      f.level === 'L3' &&
      f.domain === datapoint.domain &&
      f.field_key.startsWith(datapoint.field_key + '_')
    );
  }, [allCompanyData, datapoint.field_key, datapoint.domain]);

  const combinedData = useMemo(() => {
    return buildL2CombinedData(datapoint.field_key, datapoint.value, drivers);
  }, [datapoint.field_key, datapoint.value, drivers]);

  const contextHint = useMemo(() => {
    const hints: string[] = [`L2 Datapoint: ${datapoint.display_name || datapoint.field_key}`, `Domain: ${datapoint.domain}`];
    if (datapoint.value) hints.push('Has L2 analysis value');
    if (drivers.length > 0) {
      hints.push('Contains L3 drivers');
    }
    return hints.join('. ') + '.';
  }, [datapoint, drivers]);

  const { data: committedDesign } = useCommittedDesign(
    datapoint.field_key,
    datapoint.domain,
    defaultPreset || '1'
  );

  // Register ref with parent for focus detection
  useEffect(() => {
    if (onRegisterRef && circleRef.current) {
      onRegisterRef(datapoint.field_key, circleRef.current);
    }
    return () => {
      if (onRegisterRef) {
        onRegisterRef(datapoint.field_key, null);
      }
    };
  }, [onRegisterRef, datapoint.field_key]);

  // Calculate angle for this dot's radius line
  const sectionWidth = sectionEndAngle - sectionStartAngle;
  const angleStep = sectionWidth / (totalInSection + 1);
  const angle = sectionStartAngle + angleStep * (datapointIndex + 1);

  // Calculate radius based on primary score
  const score = datapoint.primaryScore ?? datapoint.score ?? 5;
  const scorePercent = Math.max(0, Math.min(10, score)) / 10;
  const radius = innerRadius + (outerRadius - innerRadius) * scorePercent;

  // Convert polar to cartesian
  const { x, y } = polarToCartesian(centerX, centerY, radius, angle);

  // Calculate inner radius point for radius line
  const innerPoint = polarToCartesian(centerX, centerY, innerRadius, angle);

  // Color based on score
  const fillColor = getScoreColor(score);

  // Dot size - constant
  const baseRadius = 8;
  const hoverRadius = 12;
  const currentRadius = isHovered ? hoverRadius : baseRadius;

  // Track the circle's screen position via RAF – start early so screenPos is ready before card renders
  const shouldTrack = pullT > 0 && (isFocused || stickyFocused);
  useEffect(() => {
    if (!shouldTrack || !circleRef.current) {
      setScreenPos(null);
      return;
    }

    let rafId: number;
    let lastX = 0;
    let lastY = 0;
    let lastR = 0;

    const track = () => {
      if (circleRef.current) {
        const rect = circleRef.current.getBoundingClientRect();
        const cx = rect.x + rect.width / 2;
        const cy = rect.y + rect.height / 2;
        const cr = rect.width / 2;
        // Only update state when position actually changes (avoid re-renders)
        if (Math.abs(cx - lastX) > 0.5 || Math.abs(cy - lastY) > 0.5 || Math.abs(cr - lastR) > 0.3) {
          lastX = cx;
          lastY = cy;
          lastR = cr;
          setScreenPos({ x: cx, y: cy, r: cr });
        }
      }
      rafId = requestAnimationFrame(track);
    };

    rafId = requestAnimationFrame(track);
    return () => cancelAnimationFrame(rafId);
  }, [shouldTrack]);

  return (
    <>
      <g
        className="cursor-pointer"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}>

        {/* Radius line from inner edge to dot */}
        <line
          x1={innerPoint.x}
          y1={innerPoint.y}
          x2={x}
          y2={y}
          stroke="hsl(var(--border))"
          strokeWidth={1}
          strokeOpacity={0.4}
          className="pointer-events-none" />


        {/* Dot circle - always visible as anchor */}
        <circle
          ref={circleRef}
          cx={x}
          cy={y}
          r={currentRadius}
          fill={fillColor}
          opacity={1}
          style={{ transition: 'r 200ms ease, opacity 200ms ease' }} />


        {/* Hover ring - only when collapsed */}
        {!showAutoMagic && isHovered &&
        <circle
          cx={x}
          cy={y}
          r={currentRadius + 4}
          fill="none"
          stroke={fillColor}
          strokeWidth={2}
          strokeOpacity={0.3} />

        }

        {/* Score inside dot */}
        {showScore &&
        <text
          x={x}
          y={y}
          textAnchor="middle"
          dominantBaseline="central"
          className="pointer-events-none"
          fill="#fff"
          fontWeight={700}
          fontSize={scoreFontSize}
          opacity={scoreOpacity}
          style={{ transition: 'opacity 150ms ease' }}>

            {Math.round(score)}
          </text>
        }

        {/* Name label centered below dot */}
        {showName &&
        <text
          x={x}
          y={y + baseRadius + 4}
          textAnchor="middle"
          dominantBaseline="hanging"
          className="pointer-events-none fill-foreground"
          fontSize={nameFontSize}
          fontWeight={500}
          opacity={(isFocused || stickyFocused) && pullT >= 1 ? 0 : nameOpacity}
          style={{ transition: 'opacity 150ms ease' }}>

            {datapoint.display_name || datapoint.field_key}
          </text>
        }

      </g>

      {pullT > 0 && (isFocused || stickyFocused) && screenPos && createPortal(
        (() => {
          const headerOffset = 60;

          // Gauge matches dot's actual screen size — zoom IS the animation
          const gaugeX = screenPos.x;
          const gaugeY = screenPos.y;
          const gaugeScale = Math.min(screenPos.r / 72, 1.0);

          const handleClose = () => {
            if (onRequestZoomOut) {
              onRequestZoomOut(pullStart - 0.5);
            }
          };
          return (
            <>
            {/* Card */}
            <div
              onWheel={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (pullT < 1 || e.deltaY > 0) {
                  const canvas = document.querySelector('.react-transform-wrapper');
                  if (canvas) {
                    canvas.dispatchEvent(new WheelEvent('wheel', {
                      deltaX: e.deltaX,
                      deltaY: e.deltaY,
                      clientX: e.clientX,
                      clientY: e.clientY,
                      bubbles: true
                    }));
                  }
                }
              }}
              style={{
                position: 'fixed',
                left: screenPos.x - SCREEN_CARD_WIDTH / 2,
                top: screenPos.y - headerOffset,
                width: SCREEN_CARD_WIDTH,
                height: SCREEN_CARD_HEIGHT,
                zIndex: 50,
                pointerEvents: pullT > 0.1 ? 'auto' : 'none',
                opacity: pullT
              }}>

              <div
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: '16px',
                  backgroundColor: 'hsl(var(--card))',
                  boxShadow: '0 8px 32px rgba(0,0,0,0.22)',
                  border: '1px solid hsl(var(--border))',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column'
                }}
                className="text-card-foreground">

                {/* Header spacer (gauge+title rendered as floating overlays) */}
                  <div
                  style={{
                    padding: '24px 32px 0',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '12px',
                    position: 'relative',
                    minHeight: '160px'
                  }}>

                  <button
                    onClick={handleClose}
                    style={{
                      position: 'absolute',
                      top: '16px',
                      right: '16px',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '4px',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                    className="text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                    <X className="h-5 w-5" />
                  </button>
                  <div style={{ marginTop: '100px' }} />
                </div>

                {/* Tab bar */}
                <div
                  style={{
                    display: 'flex',
                    gap: '4px',
                    padding: '12px 32px 0',
                    borderBottom: '1px solid hsl(var(--border))'
                  }}>

                  {TABS.map((tab) =>
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    style={{
                      fontSize: '13px',
                      fontWeight: activeTab === tab.key ? 600 : 400,
                      padding: '6px 12px',
                      marginBottom: '-1px',
                      background: 'none',
                      border: 'none',
                      borderBottomStyle: 'solid',
                      borderBottomWidth: '2px',
                      borderBottomColor: activeTab === tab.key ? 'hsl(var(--primary))' : 'transparent',
                      cursor: 'pointer'
                    }}
                    className={activeTab === tab.key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}>

                      {tab.label}
                    </button>
                  )}
                </div>

                {/* Tab content */}
                {activeTab === 'overview' &&
                <div
                  onWheel={(e) => {
                    e.stopPropagation();
                  }}
                  style={{
                    flex: 1,
                    overflow: 'auto',
                    padding: '20px 32px',
                    fontSize: '13px',
                    lineHeight: '1.5'
                  }}>

                    {(datapoint.primaryScoreReasoning || datapoint.score_reasoning) &&
                  <p className="text-foreground mb-4 leading-relaxed text-lg">
                        {datapoint.primaryScoreReasoning || datapoint.score_reasoning}
                      </p>
                  }
                    {datapoint.value && typeof datapoint.value === 'string' &&
                  <p className="text-muted-foreground leading-relaxed">{datapoint.value}</p>
                  }
                    {!datapoint.primaryScoreReasoning && !datapoint.score_reasoning && !datapoint.value &&
                  <p className="text-muted-foreground italic">No overview data available.</p>
                  }
                  </div>
                }

                {activeTab === 'sourceData' &&
                <div
                  onWheel={(e) => {
                    e.stopPropagation();
                  }}
                  style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>

                    <div style={{ flex: 1, overflow: 'auto', padding: '20px 32px', fontSize: '13px', lineHeight: '1.5' }}>
                      <AutoMagicRenderer
                      data={combinedData}
                      contextHint={contextHint}
                      styleTemplate={committedDesign?.instruction ?? null}
                      fieldKey={datapoint.field_key}
                      domain={datapoint.domain}
                      showTitle={false}
                      showRedesignButton={false} />

                    </div>
                  </div>
                }

                {activeTab === 'solutions' &&
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
                    <Lightbulb className="h-10 w-10 text-muted-foreground/40" />
                    <span className="text-sm text-muted-foreground">Coming Soon</span>
                  </div>
                }

                <div
                  style={{
                    borderTop: '1px solid hsl(var(--border))',
                    padding: '8px 32px',
                    display: 'flex',
                    gap: '4px'
                  }}>
                  <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                    <FileSearch className="h-3.5 w-3.5" /> Data
                  </button>
                  <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs text-muted-foreground opacity-50 cursor-not-allowed" disabled>
                    <Send className="h-3.5 w-3.5" /> Update
                  </button>
                  <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs text-muted-foreground opacity-50 cursor-not-allowed" disabled>
                    <MessageSquare className="h-3.5 w-3.5" /> Discuss
                  </button>
                </div>
              </div>
            </div>

            {/* Floating gauge - drifts from dot to card header */}
            <div
              style={{
                position: 'fixed',
                left: gaugeX,
                top: gaugeY,
                zIndex: 51,
                opacity: pullT,
                transform: `translate(-50%, -50%) scale(${gaugeScale})`,
                pointerEvents: 'none'
              }}>
              <ScoreGauge score={gaugeAnimated ? score * pullT : 0} size={160} />
            </div>

            {/* Floating title - sits on top of card like the SVG label */}
            <div
              style={{
                position: 'fixed',
                left: screenPos.x,
                top: screenPos.y + screenPos.r + 6,
                zIndex: 52,
                opacity: pullT,
                transform: 'translateX(-50%)',
                pointerEvents: 'none',
                fontSize: '24px',
                fontWeight: 500,
                whiteSpace: 'nowrap',
                letterSpacing: '-0.02em'
              }}
              className="text-foreground">
              {datapoint.display_name || datapoint.field_key}
            </div>

            </>);

        })(),
        document.body
      )}
    </>);

}