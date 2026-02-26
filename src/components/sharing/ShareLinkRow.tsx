import { useState } from 'react';
import { format } from 'date-fns';
import { Copy, Trash2, ExternalLink, ToggleLeft, ToggleRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TableCell, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import type { ShareLink } from '@/hooks/useShareLinks';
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

interface ShareLinkRowProps {
  link: ShareLink;
  onToggleActive: (id: string, isActive: boolean) => void;
  onDelete: (id: string) => void;
  isUpdating: boolean;
  isDeleting: boolean;
}

const pageTypeLabels: Record<string, string> = {
  canvas: 'Canvas',
  report: 'Report',
  deck: 'Deck',
};

const pageTypeColors: Record<string, string> = {
  canvas: 'bg-blue-500/10 text-blue-500',
  report: 'bg-green-500/10 text-green-500',
  deck: 'bg-purple-500/10 text-purple-500',
};

export function ShareLinkRow({ 
  link, 
  onToggleActive, 
  onDelete, 
  isUpdating, 
  isDeleting 
}: ShareLinkRowProps) {
  const { toast } = useToast();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const shareUrl = `${window.location.origin}/s/${link.token}`;
  
  const isExpired = link.expires_at && new Date(link.expires_at) < new Date();
  const isLimitReached = link.visit_limit !== null && link.visit_count >= link.visit_limit;
  const isInactive = !link.is_active || isExpired || isLimitReached;

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({
        title: 'Copied to clipboard',
        description: 'Share link has been copied.',
      });
    } catch {
      toast({
        title: 'Failed to copy',
        description: 'Please copy the link manually.',
        variant: 'destructive',
      });
    }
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
    return <Badge variant="default" className="bg-green-500/10 text-green-500 border-green-500/20">Active</Badge>;
  };

  return (
    <TableRow className={isInactive ? 'opacity-60' : ''}>
      <TableCell>
        <div className="flex flex-col gap-1">
          <span className="font-medium">{link.name || 'Unnamed link'}</span>
          <span className="text-xs text-muted-foreground font-mono truncate max-w-[200px]">
            {link.token}
          </span>
        </div>
      </TableCell>
      <TableCell>
        <Badge className={pageTypeColors[link.page_type]}>
          {pageTypeLabels[link.page_type]}
        </Badge>
      </TableCell>
      <TableCell>
        {link.visit_limit !== null ? (
          <span>
            {link.visit_count} / {link.visit_limit}
          </span>
        ) : (
          <span className="text-muted-foreground">{link.visit_count} (unlimited)</span>
        )}
      </TableCell>
      <TableCell>
        {link.expires_at ? (
          <span className={isExpired ? 'text-destructive' : ''}>
            {format(new Date(link.expires_at), 'MMM d, yyyy')}
          </span>
        ) : (
          <span className="text-muted-foreground">Never</span>
        )}
      </TableCell>
      <TableCell>{getStatusBadge()}</TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={copyToClipboard}
            title="Copy link"
          >
            <Copy className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => window.open(shareUrl, '_blank')}
            title="Open link"
          >
            <ExternalLink className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onToggleActive(link.id, !link.is_active)}
            disabled={isUpdating}
            title={link.is_active ? 'Disable link' : 'Enable link'}
          >
            {link.is_active ? (
              <ToggleRight className="h-4 w-4 text-green-500" />
            ) : (
              <ToggleLeft className="h-4 w-4" />
            )}
          </Button>
          <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive hover:text-destructive"
                title="Delete link"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete share link?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete this share link. Anyone with the link will no longer be able to access the page.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    onDelete(link.id);
                    setShowDeleteDialog(false);
                  }}
                  disabled={isDeleting}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </TableCell>
    </TableRow>
  );
}
