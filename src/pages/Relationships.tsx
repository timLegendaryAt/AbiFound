import { useState } from 'react';
import { Plus, Search, LayoutGrid, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { RelationshipList } from '@/components/relationships/RelationshipList';
import { RelationshipCanvas } from '@/components/relationships/RelationshipCanvas';
import { AddRelationshipDialog } from '@/components/relationships/AddRelationshipDialog';
import { AppLayout } from '@/components/AppLayout';
import {
  useRelationships,
  type Relationship,
  type RelationshipType,
} from '@/hooks/useRelationships';

type FilterType = RelationshipType | 'all';
type ViewMode = 'canvas' | 'list';

export default function Relationships() {
  const [filter, setFilter] = useState<FilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRelationship, setEditingRelationship] = useState<Relationship | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('canvas');

  const {
    relationships,
    isLoading,
    createRelationship,
    updateRelationship,
    deleteRelationship,
    isCreating,
    isUpdating,
  } = useRelationships(filter);

  const handleEdit = (relationship: Relationship) => {
    setEditingRelationship(relationship);
    setDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this relationship?')) {
      deleteRelationship(id);
    }
  };

  const handleUpdateNotes = (id: string, notes: string) => {
    updateRelationship({ id, notes });
  };

  const handleUpdatePriority = (id: string, priority: number) => {
    updateRelationship({ id, priority });
  };

  const handleSubmit = (data: Parameters<typeof createRelationship>[0]) => {
    if (editingRelationship) {
      updateRelationship(
        { id: editingRelationship.id, ...data },
        { onSuccess: () => { setDialogOpen(false); setEditingRelationship(null); } }
      );
    } else {
      createRelationship(data, { onSuccess: () => { setDialogOpen(false); } });
    }
  };

  const handleOpenChange = (open: boolean) => {
    setDialogOpen(open);
    if (!open) setEditingRelationship(null);
  };

  return (
    <AppLayout>
      <div className={viewMode === 'canvas' ? 'flex flex-col h-[calc(100vh-80px)]' : 'space-y-6'}>
        <div className="flex items-center justify-between flex-shrink-0">
          <h1 className="text-3xl font-bold">Relationships</h1>
          <div className="flex items-center gap-3">
            <ToggleGroup
              type="single"
              value={viewMode}
              onValueChange={(v) => v && setViewMode(v as ViewMode)}
              className="border rounded-lg"
            >
              <ToggleGroupItem value="canvas" aria-label="Canvas view" className="px-3">
                <Circle className="h-4 w-4" />
              </ToggleGroupItem>
              <ToggleGroupItem value="list" aria-label="List view" className="px-3">
                <LayoutGrid className="h-4 w-4" />
              </ToggleGroupItem>
            </ToggleGroup>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Relationship
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 flex-shrink-0 mt-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, company, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {viewMode === 'list' && (
            <Tabs value={filter} onValueChange={(v) => setFilter(v as FilterType)}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="investor">Investors</TabsTrigger>
                <TabsTrigger value="firm">Firms</TabsTrigger>
                <TabsTrigger value="founder">Founders</TabsTrigger>
                <TabsTrigger value="vendor">Vendors</TabsTrigger>
                <TabsTrigger value="other">Other</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        </div>

        {viewMode === 'canvas' ? (
          <div className="flex-1 mt-4 min-h-0">
            <RelationshipCanvas
              relationships={relationships}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onUpdateNotes={handleUpdateNotes}
              onUpdatePriority={handleUpdatePriority}
              searchQuery={searchQuery}
            />
          </div>
        ) : (
          <RelationshipList
            relationships={relationships}
            isLoading={isLoading}
            onEdit={handleEdit}
            onDelete={handleDelete}
            searchQuery={searchQuery}
          />
        )}
      </div>

      <AddRelationshipDialog
        open={dialogOpen}
        onOpenChange={handleOpenChange}
        onSubmit={handleSubmit}
        isSubmitting={isCreating || isUpdating}
        editingRelationship={editingRelationship}
      />
    </AppLayout>
  );
}
