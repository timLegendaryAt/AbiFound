import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import type { OnboardingStage } from '@/hooks/useOnboardingStages';
import { TierSelectionCard } from '@/components/onboarding/TierSelectionCard';
import { CanvasPreviewGraphic } from '@/components/onboarding/CanvasPreviewGraphic';
import { WelcomeFeatureCards } from '@/components/onboarding/WelcomeFeatureCards';

interface OnboardingStageOverlayProps {
  stage: OnboardingStage;
  onComplete: () => Promise<void>;
  onNext?: () => void;
  onClose?: () => void;
}

export function OnboardingStageOverlay({ stage, onComplete, onNext, onClose }: OnboardingStageOverlayProps) {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleContinue = async () => {
    setLoading(true);
    try {
      await onComplete();
    } catch {













      // error handled silently
    } finally {setLoading(false);}};const handleNext = () => {if (stage.action_url) {navigate(stage.action_url);onClose?.();}};return <div className="relative h-[calc(100vh-128px)] rounded-3xl border bg-card flex flex-col items-center justify-center p-8">
      <button
      onClick={onClose}
      className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
      aria-label="Close">

        <X className="h-4 w-4" />
      </button>
      {stage.stage_key === 'choose_tier' ?
    <div className="max-w-3xl w-full">
          <TierSelectionCard onSelect={handleContinue} />
        </div> :

    <div className="max-w-3xl w-full space-y-8 text-center">
          <h1 className="text-foreground text-6xl font-thin">{stage.title}</h1>
          {stage.description &&
      <p className="text-sm text-muted-foreground whitespace-pre-line mt-[18px] pb-[10px]">{stage.description}</p>
      }
          {stage.stage_key === 'stage_1771445542974' &&
      <div className="flex justify-center">
              <CanvasPreviewGraphic />
            </div>
      }
          {stage.overlay_content &&
      <div className="text-sm text-muted-foreground whitespace-pre-line">{stage.overlay_content}</div>
      }
          {stage.stage_key === 'welcome' && <WelcomeFeatureCards />}
          <div className="flex items-center justify-center gap-1 text-sm">
            <button
          onClick={handleContinue}
          disabled={loading}
          className="text-muted-foreground hover:text-foreground underline underline-offset-4 transition-colors disabled:opacity-50 cursor-pointer">

              {loading ? 'Continuing...' : 'Go to the next step'}
            </button>
            {stage.action_url &&
        <>
                <span className="text-muted-foreground">or</span>
                <button
            onClick={handleNext}
            disabled={loading}
            className="text-muted-foreground hover:text-foreground underline underline-offset-4 transition-colors disabled:opacity-50 cursor-pointer">

                  {stage.action_label || 'Next'}
                </button>
              </>
        }
          </div>
        </div>
    }
    </div>;

}