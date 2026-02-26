import { useState } from 'react';
import { format } from 'date-fns';
import { CalendarIcon, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { SharePageType } from '@/hooks/useShareLinks';

interface CreateShareLinkDialogProps {
  onCreateLink: (params: {
    page_type: SharePageType;
    name?: string;
    visit_limit?: number | null;
    expires_at?: string | null;
  }) => Promise<unknown>;
  isCreating: boolean;
}

export function CreateShareLinkDialog({ onCreateLink, isCreating }: CreateShareLinkDialogProps) {
  const [open, setOpen] = useState(false);
  const [pageType, setPageType] = useState<SharePageType>('report');
  const [name, setName] = useState('');
  const [visitLimit, setVisitLimit] = useState('');
  const [expiresAt, setExpiresAt] = useState<Date | undefined>();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    await onCreateLink({
      page_type: pageType,
      name: name || undefined,
      visit_limit: visitLimit ? parseInt(visitLimit, 10) : null,
      expires_at: expiresAt ? expiresAt.toISOString() : null,
    });

    // Reset form
    setPageType('report');
    setName('');
    setVisitLimit('');
    setExpiresAt(undefined);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Create Share Link
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Create Share Link</DialogTitle>
            <DialogDescription>
              Create a shareable link to give non-users access to view your page.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="page-type">Page Type</Label>
              <Select value={pageType} onValueChange={(v) => setPageType(v as SharePageType)}>
                <SelectTrigger id="page-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="canvas">Canvas</SelectItem>
                  <SelectItem value="report">Report</SelectItem>
                  <SelectItem value="deck">Deck</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Name (optional)</Label>
              <Input
                id="name"
                placeholder="e.g., For Investor X"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                A label to help you remember who this link is for.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="visit-limit">Visit Limit (optional)</Label>
              <Input
                id="visit-limit"
                type="number"
                min="1"
                placeholder="Unlimited"
                value={visitLimit}
                onChange={(e) => setVisitLimit(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Maximum number of times this link can be accessed.
              </p>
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
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isCreating}>
              {isCreating ? 'Creating...' : 'Create Link'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
