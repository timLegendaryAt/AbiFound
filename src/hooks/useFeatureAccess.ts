import { useAuth } from '@/contexts/AuthContext';
import { useTierDefinitions } from '@/hooks/useTierDefinitions';

type SubscriptionTier = 'free' | 'tier1';

type FeatureName = 
  | 'canvas'
  | 'report'
  | 'deck'
  | 'workload'
  | 'diligence'
  | 'calendar'
  | 'relationships'
  | 'messages';

const FALLBACK_TIER_FEATURES: Record<string, FeatureName[]> = {
  free: ['report', 'deck', 'messages'],
  tier1: ['canvas', 'report', 'deck', 'workload', 'diligence', 'calendar', 'relationships', 'messages'],
};

export function useFeatureAccess() {
  const { tier } = useAuth();
  const { tiers, isLoading } = useTierDefinitions();

  const tierFeatures: Record<string, string[]> = isLoading || tiers.length === 0
    ? FALLBACK_TIER_FEATURES
    : Object.fromEntries(tiers.filter(t => t.is_active).map(t => [t.tier_key, t.features]));

  const hasAccess = (feature: FeatureName): boolean => {
    const currentTier = tier || 'free';
    return tierFeatures[currentTier]?.includes(feature) ?? false;
  };

  const getAvailableFeatures = (): FeatureName[] => {
    const currentTier = tier || 'free';
    return (tierFeatures[currentTier] || []) as FeatureName[];
  };

  const isFreeTier = (): boolean => {
    return tier === 'free' || !tier;
  };

  const isTier1 = (): boolean => {
    return tier === 'tier1';
  };

  return {
    hasAccess,
    getAvailableFeatures,
    isFreeTier,
    isTier1,
    tier: tier || 'free'
  };
}
