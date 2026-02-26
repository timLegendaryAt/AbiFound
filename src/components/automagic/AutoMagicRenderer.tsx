// Main AutoMagic orchestrator component
import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { AlertCircle, Bot, Undo2, Loader2 } from 'lucide-react';
import { GeneratingAnimation } from './GeneratingAnimation';
import { useAutoMagicRender } from '@/hooks/useAutoMagicRender';
import { useAutoMagicRedesign } from '@/hooks/useAutoMagicRedesign';
import { populateTemplate } from './populateTemplate';
import { useAuth } from '@/contexts/AuthContext';
import { useAutomagicSettings } from '@/hooks/useAutomagicSettings';
import { TableRenderer } from './renderers/TableRenderer';
import { MarkdownRenderer } from './renderers/MarkdownRenderer';
import { MetricsRenderer } from './renderers/MetricsRenderer';
import { ChartRenderer } from './renderers/ChartRenderer';
import { TreeRenderer } from './renderers/TreeRenderer';
import { CardsRenderer } from './renderers/CardsRenderer';
import { TextRenderer } from './renderers/TextRenderer';
import { HtmlRenderer } from './renderers/HtmlRenderer';
import { RedesignDialog, type FieldMeta } from './RedesignDialog';
import type { RenderInstruction } from './types';
import { getCommittedComponent } from './committed/registry';

function extractFieldMetadata(data: unknown): FieldMeta[] {
  if (data == null) return [];
  if (Array.isArray(data)) {
    const first = data[0];
    if (first && typeof first === 'object') {
      return Object.entries(first as Record<string, unknown>).map(([key, val]) => ({
        key,
        type: Array.isArray(val) ? 'array' : typeof val,
      }));
    }
    return [];
  }
  if (typeof data === 'object') {
    return Object.entries(data as Record<string, unknown>).map(([key, val]) => ({
      key,
      type: Array.isArray(val) ? 'array' : typeof val,
    }));
  }
  return [];
}

interface AutoMagicRendererProps {
  data: unknown;
  contextHint?: string;
  showTitle?: boolean;
  showDescription?: boolean;
  fallbackRenderer?: React.ReactNode;
  showRedesignButton?: boolean;
  onInstructionChange?: (instruction: RenderInstruction) => void;
  /** Pre-analyzed instruction - bypasses the AI analysis when provided */
  initialInstruction?: RenderInstruction;
  /** Style template from committed design — triggers AI re-render with current data */
  styleTemplate?: Record<string, unknown> | null;
  /** Unique identifier for this datapoint (for commit functionality) */
  fieldKey?: string;
  /** Domain the datapoint belongs to (for commit functionality) */
  domain?: string;
  /** Whether a committed design exists for this datapoint */
  hasCommittedDesign?: boolean;
  /** Callback when admin saves to a preset slot */
  onSaveToPreset?: (preset: string, instruction: RenderInstruction) => void;
  /** Whether AutoMagic is disabled for this field */
  isAutomagicOff?: boolean;
  /** Callback to toggle AutoMagic off */
  onToggleAutomagicOff?: () => void;
}

function RenderContent({ instruction }: { instruction: RenderInstruction }) {
  switch (instruction.type) {
    case 'table':
      return instruction.tableConfig ? (
        <TableRenderer config={instruction.tableConfig} />
      ) : null;

    case 'markdown':
      return instruction.markdownContent ? (
        <MarkdownRenderer content={instruction.markdownContent} />
      ) : null;

    case 'metrics':
      return instruction.metricsConfig ? (
        <MetricsRenderer config={instruction.metricsConfig} />
      ) : null;

    case 'chart':
      return instruction.chartConfig ? (
        <ChartRenderer config={instruction.chartConfig} />
      ) : null;

    case 'tree':
      return <TreeRenderer data={instruction.treeData} />;

    case 'cards':
      return instruction.cardsConfig ? (
        <CardsRenderer config={instruction.cardsConfig} />
      ) : null;

    case 'html':
      return instruction.htmlContent ? (
        <HtmlRenderer content={instruction.htmlContent} />
      ) : null;

    case 'text':
    default:
      return <TextRenderer content={instruction.textContent || ''} />;
  }
}

export function AutoMagicRenderer({
  data,
  contextHint,
  showTitle = true,
  showDescription = true,
  fallbackRenderer,
  showRedesignButton = false,
  onInstructionChange,
  initialInstruction,
  styleTemplate,
  fieldKey,
  domain,
  hasCommittedDesign = false,
  onSaveToPreset,
  isAutomagicOff = false,
  onToggleAutomagicOff,
}: AutoMagicRendererProps) {
  const { isActuallyAdmin } = useAuth();
  const { defaultPrompt: adminDefaultPrompt } = useAutomagicSettings();
  
  const availableFields = useMemo(() => extractFieldMetadata(data), [data]);

  // Deterministic path: when a committed design (styleTemplate) exists,
  // populate it with data locally — no AI call, instant, 100% consistent across companies
  const deterministicInstruction = styleTemplate
    ? populateTemplate(styleTemplate, data)
    : null;

  // AI path: only used when no committed design AND no initial instruction
  const { instruction: aiInstruction, isLoading, error } = useAutoMagicRender(data, { 
    contextHint,
    enabled: !initialInstruction && !deterministicInstruction,
  });
  const [instructionHistory, setInstructionHistory] = useState<RenderInstruction[]>(
    initialInstruction ? [initialInstruction] : []
  );
  const [isRedesignOpen, setIsRedesignOpen] = useState(false);
  const [isRedesigning, setIsRedesigning] = useState(false);

  // Persist field selections per datapoint
  const fieldsStorageKey = domain && fieldKey ? `automagic_fields_${domain}_${fieldKey}` : null;
  const [savedFieldSelections, setSavedFieldSelections] = useState<Set<string> | undefined>(() => {
    if (!fieldsStorageKey) return undefined;
    const stored = localStorage.getItem(fieldsStorageKey);
    if (!stored) return undefined;
    try {
      return new Set(JSON.parse(stored) as string[]);
    } catch {
      return undefined;
    }
  });
  
  // Resolve the initial prompt: localStorage per-section > admin default > empty
  const localStorageKey = domain && fieldKey ? `automagic_prompt_${domain}_${fieldKey}` : null;
  const resolveDefaultPrompt = () => {
    if (localStorageKey) {
      const saved = localStorage.getItem(localStorageKey);
      if (saved) return saved;
    }
    return adminDefaultPrompt || '';
  };
  const [lastRedesignPrompt, setLastRedesignPrompt] = useState(resolveDefaultPrompt);

  // Redesign functionality
  const { redesign } = useAutoMagicRedesign({
    onSuccess: (newInstruction) => {
      setInstructionHistory(prev => [...prev, newInstruction]);
      onInstructionChange?.(newInstruction);
      setIsRedesigning(false);
    },
    onError: () => {
      setIsRedesigning(false);
    }
  });

  // Current instruction: history > deterministic > AI
  const instruction = instructionHistory.length > 0 
    ? instructionHistory[instructionHistory.length - 1] 
    : (deterministicInstruction || aiInstruction);

  const handleFieldSelectionsChange = (fields: Set<string>) => {
    setSavedFieldSelections(fields);
    if (fieldsStorageKey) {
      localStorage.setItem(fieldsStorageKey, JSON.stringify(Array.from(fields)));
    }
  };

  const handleRedesignSubmit = async (userRequest: string) => {
    setLastRedesignPrompt(userRequest);
    // Save to localStorage for per-section memory
    if (localStorageKey) {
      localStorage.setItem(localStorageKey, userRequest);
    }
    setIsRedesignOpen(false);
    setIsRedesigning(true);
    
    await redesign({
      jsonData: data,
      currentType: instruction?.type || 'text',
      userRequest,
    });
  };

  const handleUndo = () => {
    setInstructionHistory(prev => {
      const newHistory = prev.slice(0, -1);
      const previousInstruction = newHistory.length > 0 
        ? newHistory[newHistory.length - 1] 
        : aiInstruction;
      onInstructionChange?.(previousInstruction!);
      return newHistory;
    });
  };

  if (isLoading || isRedesigning) {
    return <GeneratingAnimation message={isRedesigning ? "Redesigning" : "Analyzing data"} />;
  }

  if (error && fallbackRenderer) {
    return <>{fallbackRenderer}</>;
  }

  if (!instruction) {
    if (fallbackRenderer) {
      return <>{fallbackRenderer}</>;
    }
    
    // Default fallback: show raw data
    const content = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    return <TextRenderer content={content} />;
  }

  const canSavePreset = isActuallyAdmin && fieldKey && domain && instruction && onSaveToPreset;

  return (
    <div className="relative space-y-3 group">
      {/* Agent action buttons */}
      {showRedesignButton && isActuallyAdmin && (
        <div className="absolute -top-1 -right-1 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
          {/* Undo button - only visible when there's history */}
          {instructionHistory.length > 0 && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleUndo}
                    className="h-7 w-7 bg-background/80 backdrop-blur-sm hover:bg-accent"
                  >
                    <Undo2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left">
                  <p>Undo last redesign</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}

          {/* Save to preset buttons - only for super admins */}
          {canSavePreset && (
            <div className="flex items-center gap-0.5 bg-background/80 backdrop-blur-sm rounded-md px-1.5 py-0.5">
              <span className="text-[10px] text-muted-foreground mr-0.5">Save:</span>
              {['1', '2', '3'].map(p => (
                <Button
                  key={p}
                  variant="ghost"
                  size="icon"
                  onClick={() => onSaveToPreset!(p, instruction!)}
                  className="h-6 w-6 text-xs font-medium hover:bg-accent"
                >
                  {p}
                </Button>
              ))}
            </div>
          )}
          
          {/* Redesign button */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsRedesignOpen(true)}
                  className="h-7 w-7 bg-background/80 backdrop-blur-sm hover:bg-accent"
                >
                  <Bot className="h-4 w-4 text-primary" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left">
                <p>Ask AI to redesign this section</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      )}

      {/* Optional title */}
      {showTitle && instruction.title && (
        <h4 className="font-medium text-foreground">{instruction.title}</h4>
      )}

      {/* Error indicator (non-blocking) */}
      {error && (
        <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
          <AlertCircle className="h-3 w-3" />
          <span>Analysis limited: {error}</span>
        </div>
      )}

      {/* Rendered content */}
      <RenderContent instruction={instruction} />

      {/* Redesign dialog */}
      {showRedesignButton && isActuallyAdmin && (
        <RedesignDialog
          open={isRedesignOpen}
          onOpenChange={setIsRedesignOpen}
          onSubmit={handleRedesignSubmit}
          defaultValue={lastRedesignPrompt}
          availableFields={availableFields}
          initialSelectedFields={savedFieldSelections}
          onFieldSelectionsChange={handleFieldSelectionsChange}
          isAutomagicOff={isAutomagicOff}
          onToggleAutomagicOff={onToggleAutomagicOff}
        />
      )}
    </div>
  );
}
