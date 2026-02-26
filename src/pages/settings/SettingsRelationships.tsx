import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RelationshipList } from '@/components/relationships/RelationshipList';
import { AddRelationshipDialog } from '@/components/relationships/AddRelationshipDialog';
import {
  useRelationships,
  type Relationship,
  type RelationshipType,
} from '@/hooks/useRelationships';

type FilterType = RelationshipType | 'all';

export default function SettingsRelationships() {
  const [filter, setFilter] = useState<FilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRelationship, setEditingRelationship] = useState<Relationship | null>(null);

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

  const handleSubmit = (data: Parameters<typeof createRelationship>[0]) => {
    if (editingRelationship) {
      updateRelationship(
        { id: editingRelationship.id, ...data },
        {
          onSuccess: () => {
            setDialogOpen(false);
            setEditingRelationship(null);
          },
        }
      );
    } else {
      createRelationship(data, {
        onSuccess: () => {
          setDialogOpen(false);
        },
      });
    }
  };

  const handleOpenChange = (open: boolean) => {
    setDialogOpen(open);
    if (!open) {
      setEditingRelationship(null);
    }
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Relationships</h1>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Relationship
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, company, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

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
        </div>

        <RelationshipList
          relationships={relationships}
          isLoading={isLoading}
          onEdit={handleEdit}
          onDelete={handleDelete}
          searchQuery={searchQuery}
        />
      </div>

      <AddRelationshipDialog
        open={dialogOpen}
        onOpenChange={handleOpenChange}
        onSubmit={handleSubmit}
        isSubmitting={isCreating || isUpdating}
        editingRelationship={editingRelationship}
      />
    </>
  );
}
