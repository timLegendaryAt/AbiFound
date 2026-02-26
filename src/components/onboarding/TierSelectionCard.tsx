import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check } from 'lucide-react';
import { useTierDefinitions } from '@/hooks/useTierDefinitions';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface TierSelectionCardProps {
  onSelect: () => void;
}

export function TierSelectionCard({ onSelect }: TierSelectionCardProps) {
  const { tiers, isLoading } = useTierDefinitions();
  const { company } = useAuth();
  const { toast } = useToast();
  const [selecting, setSelecting] = useState<string | null>(null);

  const activeTiers = tiers.filter(t => t.is_active).sort((a, b) => a.sort_order - b.sort_order);

  const handleSelect = async (tierKey: string) => {
    if (!company) return;
    setSelecting(tierKey);
    try {
      const { error } = await supabase
        .from('companies')
        .update({ tier: tierKey as any })
        .eq('id', company.id);
      if (error) throw error;
      onSelect();
    } catch (err: any) {
      toast({ title: 'Error selecting tier', description: err.message, variant: 'destructive' });
      setSelecting(null);
    }
  };

  if (isLoading) {
    return <div className="text-muted-foreground">Loading plans...</div>;
  }

  if (activeTiers.length === 0) {
    return <div className="text-muted-foreground">No plans available.</div>;
  }

  return (
    <div className="w-full max-w-3xl mx-auto space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-light text-foreground">Choose Your Plan</h1>
        <p className="text-sm text-muted-foreground">Select the plan that works best for you.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {activeTiers.map(tier => {
          const features: string[] = Array.isArray(tier.pricing_features) ? tier.pricing_features : [];
          const isHighlighted = tier.is_highlighted;

          return (
            <Card
              key={tier.id}
              className={cn(
                'relative flex flex-col transition-all overflow-hidden',
                isHighlighted && 'border-primary shadow-lg ring-2 ring-primary/20 opacity-60 pointer-events-none'
              )}
            >
              {isHighlighted && (
                <Badge className="absolute top-4 -right-8 rotate-45 bg-muted text-muted-foreground px-8 py-1 text-[10px] z-10 shadow-sm">
                  Coming Soon
                </Badge>
              )}
              <CardHeader className="text-center pb-2">
                <CardTitle className="text-xl">{tier.display_name}</CardTitle>
                {tier.price_label && (
                  <p className="text-3xl font-bold text-foreground mt-2">{tier.price_label}</p>
                )}
                {tier.description && (
                  <p className="text-sm text-muted-foreground mt-1">{tier.description}</p>
                )}
              </CardHeader>
              <CardContent className="flex-1 flex flex-col">
                {features.length > 0 && (
                  <ul className="space-y-2 mb-6 flex-1">
                    {features.map((feature, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                        <Check className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Button
                  className="w-full"
                  variant={isHighlighted ? 'default' : 'outline'}
                  onClick={() => handleSelect(tier.tier_key)}
                  disabled={selecting !== null}
                >
                  {selecting === tier.tier_key ? 'Selecting...' : (tier.cta_label || 'Select')}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
