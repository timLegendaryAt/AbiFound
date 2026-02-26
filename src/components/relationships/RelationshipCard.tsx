import { useState } from 'react';
import { MoreHorizontal, Mail, Phone, Globe, Pencil, Trash2, Calendar, Loader2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useScheduleMeeting } from '@/hooks/useScheduleMeeting';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import type { Relationship, RelationshipType } from '@/hooks/useRelationships';

interface RelationshipCardProps {
  relationship: Relationship;
  onEdit: (relationship: Relationship) => void;
  onDelete: (id: string) => void;
}

const typeColors: Record<RelationshipType, string> = {
  investor: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20',
  firm: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  founder: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
  vendor: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20',
  other: 'bg-muted text-muted-foreground border-border',
};

const typeLabels: Record<RelationshipType, string> = {
  investor: 'Investor',
  firm: 'Firm',
  founder: 'Founder',
  vendor: 'Vendor',
  other: 'Other',
};

export function RelationshipCard({ relationship, onEdit, onDelete }: RelationshipCardProps) {
  const [scheduling, setScheduling] = useState(false);
  const { findBestTime, sendProposal } = useScheduleMeeting();
  const { user, company } = useAuth();
  const initials = relationship.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <Card className="group hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          <Avatar className="h-12 w-12">
            <AvatarImage src={relationship.avatar_url || undefined} />
            <AvatarFallback className="bg-primary/10 text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-medium truncate">{relationship.name}</h3>
              <Badge variant="outline" className={typeColors[relationship.type]}>
                {typeLabels[relationship.type]}
              </Badge>
            </div>

            {relationship.company && (
              <p className="text-sm text-muted-foreground truncate">
                {relationship.company}
              </p>
            )}

            <div className="flex items-center gap-3 mt-2">
              {relationship.email && (
                <a
                  href={`mailto:${relationship.email}`}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  title={relationship.email}
                >
                  <Mail className="h-4 w-4" />
                </a>
              )}
              {relationship.phone && (
                <a
                  href={`tel:${relationship.phone}`}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  title={relationship.phone}
                >
                  <Phone className="h-4 w-4" />
                </a>
              )}
              {relationship.website && (
                <a
                  href={relationship.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  title={relationship.website}
                >
                  <Globe className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8"
                  disabled={scheduling}
                  onClick={async () => {
                    if (!user?.id || !company?.id) return;
                    setScheduling(true);
                    toast.info('Finding best meeting time...');
                    try {
                      const result = await findBestTime(relationship.id);
                      if (result && result.proposedSlots.length > 0) {
                        await sendProposal(
                          relationship.id,
                          relationship.name,
                          result.proposedSlots[0],
                          company.id,
                          user.id,
                        );
                      }
                    } finally {
                      setScheduling(false);
                    }
                  }}
                >
                  {scheduling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calendar className="h-4 w-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Schedule Meeting</TooltipContent>
            </Tooltip>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit(relationship)}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onDelete(relationship.id)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {relationship.notes && (
          <p className="text-sm text-muted-foreground mt-3 line-clamp-2">
            {relationship.notes}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
