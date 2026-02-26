// Individual L2 datapoint with score tooltip and research data footer
// This file can be deleted when removing the Temp page

import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, FileSearch, Loader2, Send, MessageSquare, Bot, Code, RotateCcw, PenLine } from 'lucide-react';
import { useAutomagicDisabled, useToggleAutomagicDisabled } from '@/hooks/useAutomagicDisabled';
import { Button } from '@/components/ui/button';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { AutoMagicRenderer } from '@/components/automagic/AutoMagicRenderer';
import { RedesignDialog } from '@/components/automagic/RedesignDialog';
import { GeneratingAnimation } from '@/components/automagic/GeneratingAnimation';
import { TextRenderer } from '@/components/automagic/renderers/TextRenderer';
import { useAutoMagicRender } from '@/hooks/useAutoMagicRender';
import { useAllCommittedDesigns, useCommitDesign } from '@/hooks/useCommittedDesigns';
import { useDefaultPreset } from '@/hooks/useDefaultPreset';
import { useAuth } from '@/contexts/AuthContext';
import { usePublicView } from '@/contexts/PublicViewContext';
import { getCommittedComponent } from '@/components/automagic/committed/registry';
import type { RenderInstruction } from '@/components/automagic/types';
import type { L2DatapointWithDrivers } from './reportHelpers';
import { formatFieldLabel, getResearchData, buildL2CombinedData } from './reportHelpers';
import { RevisionDialog } from './RevisionDialog';
import type { Json } from '@/integrations/supabase/types';

interface L2DatapointCardProps {
  datapoint: L2DatapointWithDrivers;
  domain: string;
}

// Format context fact value for display
function formatContextValue(value: Json): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value.toLocaleString();
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return JSON.stringify(value);
}

// Render text with clickable links that open in new windows
function renderWithLinks(text: string): React.ReactNode {
  const urlPattern = /(https?:\/\/[^\s<>"{}|\\^`[\]]+)/g;
  const parts = text.split(urlPattern);
  
  if (parts.length === 1) {
    return text;
  }
  
  return parts.map((part, index) => {
    if (urlPattern.test(part)) {
      urlPattern.lastIndex = 0;
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
        >
          {part}
        </a>
      );
    }
    return part;
  });
}

export function L2DatapointCard({ datapoint, domain }: L2DatapointCardProps) {
  const { isActuallyAdmin } = useAuth();
  const publicView = usePublicView();
  const { defaultPreset, isLoading: isLoadingPreset } = useDefaultPreset();
  const { isDisabled: isAutomagicOff, isLoading: isLoadingDisabled } = useAutomagicDisabled(datapoint.field_key, domain);
  const { mutate: toggleDisabled } = useToggleAutomagicDisabled();
  const [hasVisualized, setHasVisualized] = useState(false);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [isRedesignDialogOpen, setIsRedesignDialogOpen] = useState(false);
  const [isRevisionDialogOpen, setIsRevisionDialogOpen] = useState(false);
  const [overridePromoted, setOverridePromoted] = useState(false);
  const [commitVersion, setCommitVersion] = useState(0);

  // Use system default until user picks one
  const currentPreset = activePreset || defaultPreset;

  const displayName = formatFieldLabel(datapoint.field_key, datapoint.display_name);
  const researchData = getResearchData(datapoint.field_key, datapoint.drivers);

  // Fetch all committed designs for this datapoint
  const { data: allDesigns = [], isLoading: isLoadingCommitted } = useAllCommittedDesigns(
    datapoint.field_key,
    domain
  );

  const { mutate: commitDesign } = useCommitDesign();

  // Get the design for the active preset
  const activeDesign = useMemo(() => {
    return allDesigns.find(d => d.preset === currentPreset) || null;
  }, [allDesigns, currentPreset]);

  // Check which presets have saved designs
  const presetHasDesign = useMemo(() => {
    const map: Record<string, boolean> = { '1': false, '2': false, '3': false };
    allDesigns.forEach(d => { map[d.preset] = true; });
    return map;
  }, [allDesigns]);

  // Build combined data for AutoMagic — prioritize structured arrays
  const combinedData = useMemo(() => {
    return buildL2CombinedData(datapoint.field_key, datapoint.value, datapoint.drivers);
  }, [datapoint]);

  const rawContent = JSON.stringify(combinedData, null, 2);

  const contextHint = useMemo(() => {
    const hints: string[] = [`L2 Datapoint: ${displayName}`, `Domain: ${domain}`];
    if (datapoint.value) hints.push('Has L2 analysis value');
    if (datapoint.drivers.length > 0) {
      hints.push('Contains L3 drivers');
    }
    return hints.join('. ') + '.';
  }, [displayName, domain, datapoint]);

  const displayScore = datapoint.primaryScore;

  const hasActiveDesign = !!activeDesign?.instruction;

  // Check for a promoted JSX component in the registry
  const PromotedComponent = useMemo(
    () => getCommittedComponent(domain, datapoint.field_key),
    [domain, datapoint.field_key]
  );

  const shouldAutoRun = !isLoadingCommitted && !isLoadingPreset && !activeDesign && !hasVisualized;

  const { instruction: autoInstruction, isLoading: isVisualizing, triggerAnalysis } = useAutoMagicRender(
    combinedData,
    { contextHint, enabled: !hasActiveDesign, autoRun: shouldAutoRun }
  );

  // When auto-run completes with a result, mark as visualized
  const prevAutoInstruction = useRef(autoInstruction);
  useEffect(() => {
    if (autoInstruction && !prevAutoInstruction.current && !hasVisualized) {
      setHasVisualized(true);
    }
    prevAutoInstruction.current = autoInstruction;
  }, [autoInstruction, hasVisualized]);

  const handleAutoMagic = async () => {
    await triggerAnalysis();
    setHasVisualized(true);
    if (PromotedComponent) setOverridePromoted(true);
  };

  const handleSaveToPreset = (preset: string, instruction: RenderInstruction) => {
    commitDesign(
      { fieldKey: datapoint.field_key, domain, instruction, preset },
      {
        onSuccess: () => {
          setActivePreset(preset);
          setCommitVersion(v => v + 1);
        },
      }
    );
  };

  const showCommittedDesign = hasActiveDesign;

  return (
    <div className="border rounded-lg bg-card overflow-hidden mb-12">
      {/* Header */}
      <div className="p-6">
        <div className="flex justify-between items-start gap-4">
          <h4 className="text-6xl font-bold text-foreground">{displayName}</h4>
          
          {displayScore !== null && (
            <div className="flex-shrink-0">
              {datapoint.primaryScoreReasoning ? (
                <HoverCard>
                  <HoverCardTrigger asChild>
                    <span className="text-lg font-medium text-foreground cursor-help underline decoration-dotted underline-offset-4 decoration-muted-foreground/50">
                      Score: {displayScore.toFixed(1)}
                    </span>
                  </HoverCardTrigger>
                  <HoverCardContent className="w-80 text-sm">
                    <p className="font-medium mb-1">Score Reasoning</p>
                    <p className="text-muted-foreground">{datapoint.primaryScoreReasoning}</p>
                  </HoverCardContent>
                </HoverCard>
              ) : (
                <span className="text-lg font-medium text-foreground">
                  Score: {displayScore.toFixed(1)}
                </span>
              )}
            </div>
          )}
        </div>
        
        {datapoint.primaryDescription && (
          <p className="text-base text-muted-foreground leading-relaxed mt-3 w-full">
            {datapoint.primaryDescription}
          </p>
        )}
        
        {datapoint.contextFacts.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {datapoint.contextFacts.map((fact) => (
              <div
                key={fact.id}
                className="flex flex-col gap-0.5 px-3 py-1.5 bg-muted/50 rounded-md border"
              >
                <span className="text-xs text-muted-foreground font-medium">
                  {formatFieldLabel(fact.field_key, fact.display_name)}
                </span>
                <span className="text-sm font-medium text-foreground">
                  {formatContextValue(fact.value)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Middle: Dynamic content — hidden when AutoMagic is off (admins still see robot) */}
      {isAutomagicOff ? (
        isActuallyAdmin && (
          <div className="border-t px-6 py-4 bg-muted/20 flex items-center justify-center gap-2 text-muted-foreground">
            <Bot className="h-4 w-4" />
            <span className="text-xs">AutoMagic is off for this section</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setIsRedesignDialogOpen(true)}
            >
              Configure
            </Button>
          </div>
        )
      ) : (
        <div className="border-t px-6 py-4 bg-muted/20 relative">
          {/* Show AutoMagic button only for admins, and only if not already showing a design */}
          {isActuallyAdmin && !showCommittedDesign && !hasVisualized && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleAutoMagic}
              disabled={isVisualizing || isLoadingCommitted}
              className="absolute top-3 right-4 h-7 px-2 text-xs gap-1.5 z-10"
            >
              {isVisualizing ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Visualizing...
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3" />
                  AutoMagic
                </>
              )}
            </Button>
          )}

          {isVisualizing ? (
            <GeneratingAnimation message="Creating visualization" />
          ) : isLoadingCommitted || isLoadingPreset ? (
            <GeneratingAnimation message="Loading design" />
          ) : showCommittedDesign ? (
            <AutoMagicRenderer
              key={`committed-${currentPreset}-v${commitVersion}`}
              data={combinedData}
              contextHint={contextHint}
              showTitle={false}
              showDescription={true}
              showRedesignButton={true}
              fallbackRenderer={<TextRenderer content={rawContent} />}
              styleTemplate={activeDesign!.instruction}
              fieldKey={datapoint.field_key}
              domain={domain}
              hasCommittedDesign={true}
              onSaveToPreset={handleSaveToPreset}
              isAutomagicOff={isAutomagicOff}
              onToggleAutomagicOff={() => toggleDisabled({ fieldKey: datapoint.field_key, domain, currentlyDisabled: isAutomagicOff })}
            />
          ) : PromotedComponent && !overridePromoted ? (
            <div className="relative">
              <PromotedComponent data={combinedData as Record<string, unknown>} />
              {isActuallyAdmin && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleAutoMagic}
                  disabled={isVisualizing}
                  className="absolute top-0 right-0 h-7 px-2 text-xs gap-1.5 z-10"
                >
                  <Sparkles className="h-3 w-3" />
                  Redesign
                </Button>
              )}
            </div>
          ) : hasVisualized && !hasActiveDesign ? (
            <div className="relative">
              {overridePromoted && PromotedComponent && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setOverridePromoted(false)}
                  className="absolute top-0 right-0 h-7 px-2 text-xs gap-1.5 z-10"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset to code template
                </Button>
              )}
              <AutoMagicRenderer
                data={combinedData}
                contextHint={contextHint}
                showTitle={false}
                showDescription={true}
                showRedesignButton={true}
                fallbackRenderer={<TextRenderer content={rawContent} />}
                fieldKey={datapoint.field_key}
                domain={domain}
                hasCommittedDesign={false}
                onSaveToPreset={!PromotedComponent ? handleSaveToPreset : undefined}
                isAutomagicOff={isAutomagicOff}
                onToggleAutomagicOff={() => toggleDisabled({ fieldKey: datapoint.field_key, domain, currentlyDisabled: isAutomagicOff })}
              />
            </div>
          ) : (
            <TextRenderer content={rawContent} />
          )}
        </div>
      )}

      {/* Bottom bar */}
      <div className="border-t px-6 py-3 bg-card flex items-center gap-1">
        {researchData && (
          <HoverCard>
            <HoverCardTrigger asChild>
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
                <FileSearch className="h-4 w-4 mr-2" />
                Data
              </Button>
            </HoverCardTrigger>
            <HoverCardContent className="w-[32rem] max-h-96 overflow-auto" align="start">
              <p className="font-medium mb-2 text-sm">Data</p>
              <div className="text-xs text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
                {typeof researchData === 'string' 
                  ? renderWithLinks(researchData) 
                  : renderWithLinks(JSON.stringify(researchData, null, 2))}
              </div>
            </HoverCardContent>
          </HoverCard>
        )}

        {!publicView.isPublicView && (
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground"
            onClick={() => setIsRevisionDialogOpen(true)}
          >
            <PenLine className="h-4 w-4 mr-2" />
            Revision
          </Button>
        )}
      </div>

      {/* Standalone redesign dialog for when AutoMagic is off */}
      {isAutomagicOff && isActuallyAdmin && (
        <RedesignDialog
          open={isRedesignDialogOpen}
          onOpenChange={setIsRedesignDialogOpen}
          onSubmit={() => setIsRedesignDialogOpen(false)}
          isAutomagicOff={isAutomagicOff}
          onToggleAutomagicOff={() => {
            toggleDisabled({ fieldKey: datapoint.field_key, domain, currentlyDisabled: isAutomagicOff });
            setIsRedesignDialogOpen(false);
          }}
        />
      )}

      {!publicView.isPublicView && (
        <RevisionDialog
          open={isRevisionDialogOpen}
          onOpenChange={setIsRevisionDialogOpen}
          domain={domain}
          fieldKey={datapoint.field_key}
          displayName={displayName}
        />
      )}
    </div>
  );
}
