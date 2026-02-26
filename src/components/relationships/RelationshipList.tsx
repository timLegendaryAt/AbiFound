import { Users } from 'lucide-react';
import { RelationshipCard } from './RelationshipCard';
import type { Relationship } from '@/hooks/useRelationships';

interface RelationshipListProps {
  relationships: Relationship[];
  isLoading: boolean;
  onEdit: (relationship: Relationship) => void;
  onDelete: (id: string) => void;
  searchQuery: string;
}

export function RelationshipList({
  relationships,
  isLoading,
  onEdit,
  onDelete,
  searchQuery,
}: RelationshipListProps) {
  const filteredRelationships = relationships.filter((r) => {
    const query = searchQuery.toLowerCase();
    return (
      r.name.toLowerCase().includes(query) ||
      r.company?.toLowerCase().includes(query) ||
      r.email?.toLowerCase().includes(query)
    );
  });

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-32 rounded-lg border bg-muted/50 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (filteredRelationships.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Users className="h-12 w-12 text-muted-foreground/50 mb-4" />
        <h3 className="text-lg font-medium">No relationships found</h3>
        <p className="text-sm text-muted-foreground mt-1">
          {searchQuery
            ? 'Try adjusting your search or filters'
            : 'Add your first relationship to get started'}
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {filteredRelationships.map((relationship) => (
        <RelationshipCard
          key={relationship.id}
          relationship={relationship}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
