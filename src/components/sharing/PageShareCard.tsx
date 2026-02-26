import { useState } from 'react';
import { format } from 'date-fns';
import { LayoutGrid, FileText, Presentation, Plus, Link2Off, CalendarIcon, Shield, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { TokenRow } from './TokenRow';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import type { ShareLink, SharePageType } from '@/hooks/useShareLinks';

const PUBLISHED_URL = 'https://dashboard.abifound.com';

interface PageShareCardProps {
  pageType: SharePageType;
  userTokens: ShareLink[];
  abivcToken: ShareLink | null;
  onCreateToken: (params: {
    page_type: SharePageType;
    name?: string;
    visit_limit?: number | null;
    expires_at?: string | null;
  }) => Promise<unknown>;
  onToggleActive: (id: string, isActive: boolean) => void;
  onDelete: (id: string) => void;
  isCreating: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
}

const pageTypeConfig: Record<SharePageType, { label: string; icon: React.ElementType; description: string }> = {
  dashboard: {
    label: 'Dashboard',
    icon: LayoutGrid,
    description: 'Share your visual dashboard with external viewers',
  },
  report: {
    label: 'Report',
    icon: FileText,
    description: 'Share your report with investors or stakeholders',
  },
  deck: {
    label: 'Deck',
    icon: Presentation,
    description: 'Share your pitch deck with potential investors',
  },
};

export function PageShareCard({
  pageType,
  userTokens,
  abivcToken,
  onCreateToken,
  onToggleActive,
  onDelete,
  isCreating,
  isUpdating,
  isDeleting,
}: PageShareCardProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [visitLimit, setVisitLimit] = useState('');
  const [expiresAt, setExpiresAt] = useState<Date | undefined>();
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  
  const config = pageTypeConfig[pageType];
  const Icon = config.icon;
  const baseUrl = `${PUBLISHED_URL}/view/${pageType}`;

  const resetForm = () => {
    setName('');
    setVisitLimit('');
    setExpiresAt(undefined);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateToken({
      page_type: pageType,
      name: name || undefined,
      visit_limit: visitLimit ? parseInt(visitLimit, 10) : null,
      expires_at: expiresAt ? expiresAt.toISOString() : null,
    });
    resetForm();
    setFormOpen(false);
  };

  const handleCancel = () => {
    resetForm();
    setFormOpen(false);
  };

  const copyAbivcUrl = async () => {
    if (!abivcToken) return;
    const url = `${PUBLISHED_URL}/view/${pageType}?token=${abivcToken.token}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast({ title: 'AbiVC URL copied to clipboard' });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">{config.label}</CardTitle>
            <CardDescription>{config.description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Base URL Display */}
        <div className="p-3 rounded-lg bg-muted/50 border border-dashed">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Base URL:</span>
            <code className="text-sm font-mono text-muted-foreground">{baseUrl}</code>
          </div>
        </div>

        {/* AbiVC System Token */}
        {abivcToken && (
          <div className="p-4 rounded-lg border bg-muted/30">
            <div className="flex items-center gap-2 mb-3">
              <Shield className="h-4 w-4 text-primary" />
              <span className="font-medium text-sm">AbiVC Access (System)</span>
              <Badge variant="secondary" className="text-xs">Unlimited</Badge>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <code className="px-1.5 py-0.5 rounded bg-muted text-xs font-mono">
                  {abivcToken.token}
                </code>
                <span>•</span>
                <span>{abivcToken.visit_count} visits</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={copyAbivcUrl}
                className="h-8"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span className="ml-1.5">Copy URL</span>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              This token is automatically used by AbiVC and cannot be deleted.
            </p>
          </div>
        )}

        {/* Inline Create Token Form */}
        <Collapsible open={formOpen} onOpenChange={setFormOpen}>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-center border border-dashed text-muted-foreground hover:text-foreground"
            >
              <Plus className="h-4 w-4 mr-1" />
              Add Custom Token
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-3">
            <form onSubmit={handleSubmit} className="space-y-4 p-4 rounded-lg border bg-muted/30">
              <div className="space-y-2">
                <Label htmlFor={`name-${pageType}`}>Name (optional)</Label>
                <Input
                  id={`name-${pageType}`}
                  placeholder="e.g., For Investor X"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor={`visit-limit-${pageType}`}>Visit Limit (optional)</Label>
                <Input
                  id={`visit-limit-${pageType}`}
                  type="number"
                  min="1"
                  placeholder="Unlimited"
                  value={visitLimit}
                  onChange={(e) => setVisitLimit(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Expiration Date (optional)</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        'w-full justify-start text-left font-normal',
                        !expiresAt && 'text-muted-foreground'
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {expiresAt ? format(expiresAt, 'PPP') : 'Never expires'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={expiresAt}
                      onSelect={setExpiresAt}
                      disabled={(date) => date < new Date()}
                      initialFocus
                    />
                    {expiresAt && (
                      <div className="p-2 border-t">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="w-full"
                          onClick={() => setExpiresAt(undefined)}
                        >
                          Clear date
                        </Button>
                      </div>
                    )}
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" size="sm" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={isCreating}>
                  {isCreating ? 'Creating...' : 'Create Token'}
                </Button>
              </div>
            </form>
          </CollapsibleContent>
        </Collapsible>

        {/* User Tokens List */}
        {userTokens.length > 0 ? (
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-muted-foreground">Your Access Tokens</h4>
            <div className="space-y-2">
              {userTokens.map((token) => (
                <TokenRow
                  key={token.id}
                  link={token}
                  pageType={pageType}
                  onToggleActive={onToggleActive}
                  onDelete={onDelete}
                  isUpdating={isUpdating}
                  isDeleting={isDeleting}
                />
              ))}
            </div>
          </div>
        ) : !abivcToken ? (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <Link2Off className="h-6 w-6 text-muted-foreground/50 mb-2" />
            <p className="text-sm text-muted-foreground">
              No access tokens yet
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
