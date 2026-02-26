import { useState, useEffect } from 'react';
import { SettingsLayout } from '@/components/SettingsLayout';
import { adminSections } from '@/config/adminSections';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { Save, Plus, Trash2, GripVertical } from 'lucide-react';
import { useAdminOnboardingStages, type OnboardingStage } from '@/hooks/useOnboardingStages';
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';

interface FormOption {
  id: string;
  name: string;
}

interface SortableStageCardProps {
  stage: OnboardingStage;
  editingId: string | null;
  editForm: Partial<OnboardingStage>;
  setEditForm: React.Dispatch<React.SetStateAction<Partial<OnboardingStage>>>;
  onEdit: (stage: OnboardingStage) => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete: (id: string) => void;
  isSaving: boolean;
}

function SortableStageCard({ stage, editingId, editForm, setEditForm, onEdit, onSave, onCancel, onDelete, isSaving }: SortableStageCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stage.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : 0,
  };

  return (
    <Card ref={setNodeRef} style={style}>
      {editingId === stage.id ? (
        <CardContent className="pt-6 space-y-4">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input value={editForm.title ?? ''} onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Sort Order</Label>
            <Input type="number" value={editForm.sort_order ?? 0} onChange={e => setEditForm(f => ({ ...f, sort_order: parseInt(e.target.value) || 0 }))} />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Input value={editForm.description ?? ''} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional subtitle" />
          </div>
          <div className="space-y-2">
            <Label>Overlay Content</Label>
            <Textarea value={editForm.overlay_content ?? ''} onChange={e => setEditForm(f => ({ ...f, overlay_content: e.target.value }))} rows={4} placeholder="Content shown in the overlay..." />
          </div>
          <div className="space-y-2">
            <Label>Action URL</Label>
            <Input value={editForm.action_url ?? ''} onChange={e => setEditForm(f => ({ ...f, action_url: e.target.value }))} placeholder="/settings/profile" />
            <p className="text-xs text-muted-foreground">Optional path the "Next" link navigates to.</p>
          </div>
          <div className="space-y-2">
            <Label>Action Label</Label>
            <Input value={editForm.action_label ?? ''} onChange={e => setEditForm(f => ({ ...f, action_label: e.target.value }))} placeholder="Next" />
            <p className="text-xs text-muted-foreground">Custom label for the action link. Defaults to "Next".</p>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={editForm.is_active ?? true} onCheckedChange={v => setEditForm(f => ({ ...f, is_active: v }))} />
            <Label>Active</Label>
          </div>
          <div className="flex gap-2">
            <Button onClick={onSave} disabled={isSaving} size="sm">Save</Button>
            <Button onClick={onCancel} variant="ghost" size="sm">Cancel</Button>
          </div>
        </CardContent>
      ) : (
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-3">
            <button className="cursor-grab active:cursor-grabbing touch-none" {...attributes} {...listeners}>
              <GripVertical className="h-4 w-4 text-muted-foreground" />
            </button>
            <div>
              <CardTitle className="text-base">{stage.title}</CardTitle>
              <CardDescription className="text-xs">
                Key: {stage.stage_key} · Order: {stage.sort_order} · {stage.is_active ? 'Active' : 'Inactive'}
              </CardDescription>
            </div>
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={() => onEdit(stage)}>Edit</Button>
            <Button variant="ghost" size="sm" onClick={() => onDelete(stage.id)} className="text-destructive hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
      )}
    </Card>
  );
}

function OnboardingStagesTab() {
  const { stages, isLoading, addStage, updateStage, deleteStage } = useAdminOnboardingStages();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<OnboardingStage>>({});

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  const handleAdd = () => {
    const nextOrder = stages.length > 0 ? Math.max(...stages.map(s => s.sort_order)) + 1 : 0;
    const key = `stage_${Date.now()}`;
    addStage.mutate(
      { title: 'New Stage', stage_key: key, sort_order: nextOrder },
      {
        onSuccess: () => toast({ title: 'Stage added' }),
        onError: () => toast({ title: 'Error', description: 'Failed to add stage.', variant: 'destructive' }),
      }
    );
  };

  const handleEdit = (stage: OnboardingStage) => {
    setEditingId(stage.id);
    setEditForm({ title: stage.title, description: stage.description ?? '', overlay_content: stage.overlay_content ?? '', is_active: stage.is_active, sort_order: stage.sort_order, action_url: stage.action_url ?? '', action_label: stage.action_label ?? '' });
  };

  const handleSave = () => {
    if (!editingId) return;
    updateStage.mutate(
      { id: editingId, ...editForm },
      {
        onSuccess: () => { setEditingId(null); toast({ title: 'Stage updated' }); },
        onError: () => toast({ title: 'Error', description: 'Failed to update stage.', variant: 'destructive' }),
      }
    );
  };

  const handleDelete = (id: string) => {
    deleteStage.mutate(id, {
      onSuccess: () => toast({ title: 'Stage deleted' }),
      onError: () => toast({ title: 'Error', description: 'Failed to delete stage.', variant: 'destructive' }),
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = stages.findIndex(s => s.id === active.id);
    const newIndex = stages.findIndex(s => s.id === over.id);
    const reordered = arrayMove(stages, oldIndex, newIndex);

    reordered.forEach((stage, index) => {
      if (stage.sort_order !== index) {
        updateStage.mutate({ id: stage.id, sort_order: index });
      }
    });
  };

  if (isLoading) return <div className="text-muted-foreground">Loading stages...</div>;

  const stageIds = stages.map(s => s.id);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Onboarding Stages</h2>
          <p className="text-sm text-muted-foreground">Configure the stages new users must complete before accessing the platform.</p>
        </div>
        <Button onClick={handleAdd} disabled={addStage.isPending} size="sm">
          <Plus className="h-4 w-4 mr-1" /> Add Stage
        </Button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd} modifiers={[restrictToVerticalAxis]}>
        <SortableContext items={stageIds} strategy={verticalListSortingStrategy}>
          {stages.map((stage) => (
            <SortableStageCard
              key={stage.id}
              stage={stage}
              editingId={editingId}
              editForm={editForm}
              setEditForm={setEditForm}
              onEdit={handleEdit}
              onSave={handleSave}
              onCancel={() => setEditingId(null)}
              onDelete={handleDelete}
              isSaving={updateStage.isPending}
            />
          ))}
        </SortableContext>
      </DndContext>

      {stages.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-8">No onboarding stages configured.</p>
      )}
    </div>
  );
}

export default function AdminCommunications() {
  const queryClient = useQueryClient();

  const { data: forms } = useQuery({
    queryKey: ['admin-forms-list'],
    queryFn: async () => {
      const { data, error } = await supabase.from('forms').select('id, name').order('name');
      if (error) throw error;
      return data as FormOption[];
    },
  });

  const { data: settings, isLoading } = useQuery({
    queryKey: ['app-settings-communications'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('key, value')
        .in('key', ['onboarding_form_id', 'intro_email_subject', 'intro_email_body']);
      if (error) throw error;
      const map: Record<string, string> = {};
      data?.forEach(d => { if (d.value) map[d.key] = d.value; });
      return map;
    },
  });

  const [formId, setFormId] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  useEffect(() => {
    if (settings) {
      setFormId(settings.onboarding_form_id || '');
      setEmailSubject(settings.intro_email_subject || 'Welcome — Set Up Your Account');
      setEmailBody(settings.intro_email_body || 'You have been invited to join the platform. Click the button below to set up your account and get started.');
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const entries = [
        { key: 'onboarding_form_id', value: formId },
        { key: 'intro_email_subject', value: emailSubject },
        { key: 'intro_email_body', value: emailBody },
      ];
      for (const entry of entries) {
        const { data: existing } = await supabase.from('app_settings').select('id').eq('key', entry.key).maybeSingle();
        if (existing) {
          await supabase.from('app_settings').update({ value: entry.value }).eq('key', entry.key);
        } else {
          await supabase.from('app_settings').insert({ key: entry.key, value: entry.value });
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['app-settings-communications'] });
      toast({ title: 'Saved', description: 'Communication settings updated.' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to save settings.', variant: 'destructive' });
    },
  });

  return (
    <SettingsLayout sections={adminSections}>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-2xl font-semibold">Communications</h1>
          <p className="text-muted-foreground">Configure onboarding, forms, and email templates.</p>
        </div>

        <Tabs defaultValue="onboarding" className="w-full">
          <TabsList>
            <TabsTrigger value="onboarding">Onboarding</TabsTrigger>
            <TabsTrigger value="email">Email Templates</TabsTrigger>
          </TabsList>

          <TabsContent value="onboarding" className="mt-4">
            <OnboardingStagesTab />
          </TabsContent>

          <TabsContent value="email" className="mt-4 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Founder Onboarding Form</CardTitle>
                <CardDescription>Select the form that new founders must complete before accessing the platform.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Label>Onboarding Form</Label>
                  <Select value={formId} onValueChange={setFormId}>
                    <SelectTrigger><SelectValue placeholder="Select a form..." /></SelectTrigger>
                    <SelectContent>
                      {forms?.map(f => (
                        <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Intro Email Template</CardTitle>
                <CardDescription>Customize the welcome email sent to new founders when their account is created.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Subject</Label>
                  <Input value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} placeholder="Welcome — Set Up Your Account" />
                </div>
                <div className="space-y-2">
                  <Label>Body Text</Label>
                  <Textarea value={emailBody} onChange={(e) => setEmailBody(e.target.value)} placeholder="Email body content..." rows={4} />
                  <p className="text-xs text-muted-foreground">The email will automatically include a button linking to the account setup page.</p>
                </div>
              </CardContent>
            </Card>

            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              <Save className="h-4 w-4 mr-2" />
              {saveMutation.isPending ? 'Saving...' : 'Save Settings'}
            </Button>
          </TabsContent>
        </Tabs>
      </div>
    </SettingsLayout>
  );
}
