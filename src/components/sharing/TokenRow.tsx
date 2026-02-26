import { useState } from 'react';
import { Copy, ExternalLink, Trash2, Check } from 'lucide-react';
import { format, isPast } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import type { ShareLink, SharePageType } from '@/hooks/useShareLinks';

const PUBLISHED_URL = 'https://dashboard.abifound.com';

interface TokenRowProps {
  link: ShareLink;
  pageType: SharePageType;
  onToggleActive: (id: string, isActive: boolean) => void;
  onDelete: (id: string) => void;
  isUpdating: boolean;
  isDeleting: boolean;
}

export function TokenRow({
  link,
  pageType,
  onToggleActive,
  onDelete,
  isUpdating,
  isDeleting,
}: TokenRowProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const fullUrl = `${PUBLISHED_URL}/view/${pageType}?token=${link.token}`;
  const isExpired = link.expires_at ? isPast(new Date(link.expires_at)) : false;
  const isLimitReached = link.visit_limit !== null && link.visit_count >= link.visit_limit;
  const isInactive = !link.is_active || isExpired || isLimitReached;

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    toast({ title: 'URL copied to clipboard' });
    setTimeout(() => setCopied(false), 2000);
  };

  const getStatusBadge = () => {
    if (!link.is_active) {
      return <Badge variant="secondary">Disabled</Badge>;
    }
    if (isExpired) {
      return <Badge variant="destructive">Expired</Badge>;
    }
    if (isLimitReached) {
      return <Badge variant="destructive">Limit Reached</Badge>;
    }
    return <Badge className="bg-green-500/10 text-green-600 hover:bg-green-500/20">Active</Badge>;
  };

  return (
    <div className={`flex items-center justify-between p-3 rounded-lg border bg-card ${isInactive ? 'opacity-60' : ''}`}>
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-2">
          <span className="font-medium truncate">
            {link.name || 'Unnamed Token'}
          </span>
          {getStatusBadge()}
        </div>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <code className="px-1.5 py-0.5 rounded bg-muted text-xs font-mono">
            {link.token}
          </code>
          <span>•</span>
          <span>
            {link.visit_count}{link.visit_limit ? `/${link.visit_limit}` : ''} visits
          </span>
          {link.expires_at && (
            <>
              <span>•</span>
              <span>
                {isExpired ? 'Expired' : `Expires ${format(new Date(link.expires_at), 'MMM d, yyyy')}`}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 ml-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={copyToClipboard}
          title="Copy full URL"
        >
          {copied ? (
            <Check className="h-4 w-4 text-green-500" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
        </Button>
        
        <Button
          variant="ghost"
          size="icon"
          onClick={() => window.open(fullUrl, '_blank')}
          title="Open in new tab"
          disabled={isInactive}
        >
          <ExternalLink className="h-4 w-4" />
        </Button>

        <Switch
          checked={link.is_active}
          onCheckedChange={(checked) => onToggleActive(link.id, checked)}
          disabled={isUpdating}
          title={link.is_active ? 'Disable token' : 'Enable token'}
        />

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" title="Delete token">
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Access Token</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete this access token. Anyone with this token will no longer be able to access the page.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => onDelete(link.id)}
                disabled={isDeleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
