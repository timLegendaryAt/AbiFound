import { useState, useEffect, useCallback } from 'react';
import { SettingsLayout } from '@/components/SettingsLayout';
import { adminSections } from '@/config/adminSections';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const SUPPORTED_MODELS = [
  { value: 'google/gemini-3-flash-preview', label: 'Gemini 3 Flash (Preview)' },
  { value: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'google/gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' },
  { value: 'google/gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
  { value: 'google/gemini-3-pro-preview', label: 'Gemini 3 Pro (Preview)' },
  { value: 'openai/gpt-5', label: 'GPT-5' },
  { value: 'openai/gpt-5-mini', label: 'GPT-5 Mini' },
  { value: 'openai/gpt-5-nano', label: 'GPT-5 Nano' },
  { value: 'openai/gpt-5.2', label: 'GPT-5.2' },
];

const KNOWN_AGENTS = [
  { value: 'Workflow Planner', label: 'Workflow Planner' },
  { value: 'Settings Agent', label: 'Settings Agent' },
  { value: 'Research', label: 'Research' },
  { value: 'Scheduling', label: 'Scheduling' },
];

interface ConditionGate {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  condition_prompt: string | null;
  response_template: string | null;
  streaming_response: string | null;
  execution_target: string;
  agent_name: string | null;
  model: string | null;
  priority: number;
  confidence_threshold: number;
  is_active: boolean;
  sort_order: number;
}

const emptyForm = {
  name: '',
  description: '',
  condition_prompt: '',
  response_template: '',
  streaming_response: '',
  execution_target: 'agent' as string,
  agent_name: '',
  model: '',
  priority: 50,
  confidence_threshold: 70,
  is_active: true,
};

export default function AdminGates() {
  const { company } = useAuth();
  const [gates, setGates] = useState<ConditionGate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [isSaving, setIsSaving] = useState(false);

  const fetchGates = useCallback(async () => {
    if (!company?.id) return;
    const { data, error } = await supabase
      .from('condition_gates')
      .select('*')
      .eq('company_id', company.id)
      .order('priority', { ascending: false });
    if (error) {
      console.error('Error fetching gates:', error);
    } else {
      setGates((data as unknown as ConditionGate[]) || []);
    }
    setIsLoading(false);
  }, [company?.id]);

  useEffect(() => { fetchGates(); }, [fetchGates]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (gate: ConditionGate) => {
    setEditingId(gate.id);
    setForm({
      name: gate.name,
      description: gate.description || '',
      condition_prompt: gate.condition_prompt || '',
      response_template: gate.response_template || '',
      streaming_response: gate.streaming_response || '',
      execution_target: gate.execution_target,
      agent_name: gate.agent_name || '',
      model: gate.model || '',
      priority: gate.priority,
      confidence_threshold: gate.confidence_threshold,
      is_active: gate.is_active,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!company?.id || !form.name.trim()) {
      toast.error('Gate name is required');
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        company_id: company.id,
        name: form.name.trim(),
        description: form.description || null,
        condition_prompt: form.condition_prompt || null,
        response_template: form.response_template || null,
        streaming_response: form.streaming_response || null,
        execution_target: form.execution_target,
        agent_name: form.execution_target === 'agent' ? (form.agent_name || null) : null,
        model: form.execution_target === 'model' ? (form.model || null) : null,
        priority: form.priority,
        confidence_threshold: form.confidence_threshold,
        is_active: form.is_active,
      };

      if (editingId) {
        const { error } = await supabase
          .from('condition_gates')
          .update(payload as any)
          .eq('id', editingId);
        if (error) throw error;
        toast.success('Gate updated');
      } else {
        const { error } = await supabase
          .from('condition_gates')
          .insert(payload as any);
        if (error) throw error;
        toast.success('Gate created');
      }
      setDialogOpen(false);
      fetchGates();
    } catch (err: any) {
      console.error('Error saving gate:', err);
      toast.error(err.message || 'Failed to save gate');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) return;
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('condition_gates')
        .delete()
        .eq('id', editingId);
      if (error) throw error;
      toast.success('Gate deleted');
      setDialogOpen(false);
      fetchGates();
    } catch (err: any) {
      console.error('Error deleting gate:', err);
      toast.error('Failed to delete gate');
    } finally {
      setIsSaving(false);
    }
  };

  const getTargetLabel = (gate: ConditionGate) => {
    if (gate.execution_target === 'model') {
      return SUPPORTED_MODELS.find(m => m.value === gate.model)?.label || gate.model || 'No model';
    }
    return gate.agent_name ? `Agent: ${gate.agent_name}` : 'No agent';
  };

  return (
    <SettingsLayout sections={adminSections}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Gates</h1>
            <p className="text-muted-foreground">Configure condition gates that listen to user intent and trigger actions</p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Create Gate
          </Button>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading gates...</p>
        ) : gates.length === 0 ? (
          <Card className="border-dashed">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <ShieldCheck className="h-6 w-6 text-muted-foreground" />
              </div>
              <CardTitle>No gates yet</CardTitle>
              <CardDescription>Create your first condition gate to start routing user intent.</CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {gates.map((gate) => (
              <Card
                key={gate.id}
                className="cursor-pointer transition-colors hover:bg-muted/50"
                onClick={() => openEdit(gate)}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{gate.name}</CardTitle>
                    <Badge
                      variant="secondary"
                      className={`text-xs ${gate.is_active ? 'bg-green-500/10 text-green-600 border-green-500/20' : 'bg-muted text-muted-foreground'}`}
                    >
                      {gate.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  {gate.description && (
                    <CardDescription className="line-clamp-2 mt-1">{gate.description}</CardDescription>
                  )}
                </CardHeader>
              </Card>
            ))}
          </div>
        )}

        {/* Create / Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] p-0">
            <DialogHeader className="px-6 pt-6 pb-0">
              <DialogTitle>{editingId ? 'Edit Gate' : 'Create Gate'}</DialogTitle>
              <DialogDescription>
                {editingId ? 'Update gate configuration' : 'Define a new condition gate'}
              </DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[calc(85vh-120px)]">
              <div className="space-y-5 px-6 pb-6 pt-4">
                {/* Name */}
                <div className="space-y-2">
                  <Label>Gate Name</Label>
                  <Input
                    placeholder="e.g. System Request"
                    value={form.name}
                    onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
                  />
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea
                    placeholder="Brief description of what this gate does..."
                    value={form.description}
                    onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
                    rows={2}
                  />
                </div>

                {/* Condition Prompt */}
                <div className="space-y-2">
                  <Label>Condition Prompt</Label>
                  <p className="text-xs text-muted-foreground">The evaluation criteria used to determine if user intent matches this gate.</p>
                  <Textarea
                    placeholder="e.g. Does this user query mention a specific website URL..."
                    value={form.condition_prompt}
                    onChange={(e) => setForm(f => ({ ...f, condition_prompt: e.target.value }))}
                    rows={4}
                    className="font-mono text-xs"
                  />
                </div>

                {/* Response Template */}
                <div className="space-y-2">
                  <Label>Response Template</Label>
                  <Textarea
                    placeholder="Template response when this gate triggers..."
                    value={form.response_template}
                    onChange={(e) => setForm(f => ({ ...f, response_template: e.target.value }))}
                    rows={3}
                  />
                </div>

                {/* Streaming Response */}
                <div className="space-y-2">
                  <Label>Streaming Response</Label>
                  <Textarea
                    placeholder="Message shown while processing..."
                    value={form.streaming_response}
                    onChange={(e) => setForm(f => ({ ...f, streaming_response: e.target.value }))}
                    rows={2}
                  />
                </div>

                {/* Execution Target */}
                <div className="space-y-3 border-t pt-5">
                  <Label>Execution Target</Label>
                  <Select
                    value={form.execution_target}
                    onValueChange={(v) => setForm(f => ({ ...f, execution_target: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="agent">Agent</SelectItem>
                      <SelectItem value="model">AI Model</SelectItem>
                    </SelectContent>
                  </Select>

                  {form.execution_target === 'agent' ? (
                    <div className="space-y-2">
                      <Label>Agent</Label>
                      <Select
                        value={form.agent_name}
                        onValueChange={(v) => setForm(f => ({ ...f, agent_name: v }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select an agent" />
                        </SelectTrigger>
                        <SelectContent>
                          {KNOWN_AGENTS.map((a) => (
                            <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Label>Model</Label>
                      <Select
                        value={form.model}
                        onValueChange={(v) => setForm(f => ({ ...f, model: v }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select a model" />
                        </SelectTrigger>
                        <SelectContent>
                          {SUPPORTED_MODELS.map((m) => (
                            <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>

                {/* Priority & Threshold */}
                <div className="grid gap-4 sm:grid-cols-2 border-t pt-5">
                  <div className="space-y-2">
                    <Label>Priority (1–100)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={form.priority}
                      onChange={(e) => setForm(f => ({ ...f, priority: parseInt(e.target.value) || 50 }))}
                    />
                    <p className="text-xs text-muted-foreground">Higher priority gates are evaluated first.</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Confidence Threshold: {form.confidence_threshold}%</Label>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      value={[form.confidence_threshold]}
                      onValueChange={([v]) => setForm(f => ({ ...f, confidence_threshold: v }))}
                    />
                    <p className="text-xs text-muted-foreground">Minimum AI confidence to trigger this gate.</p>
                  </div>
                </div>

                {/* Active Toggle */}
                <div className="flex items-center justify-between border-t pt-5">
                  <div>
                    <Label>Active</Label>
                    <p className="text-xs text-muted-foreground">Enable or disable this gate</p>
                  </div>
                  <Switch
                    checked={form.is_active}
                    onCheckedChange={(v) => setForm(f => ({ ...f, is_active: v }))}
                  />
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between border-t pt-5">
                  {editingId ? (
                    <Button variant="destructive" size="sm" onClick={handleDelete} disabled={isSaving}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </Button>
                  ) : (
                    <div />
                  )}
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                    <Button onClick={handleSave} disabled={isSaving}>
                      {isSaving ? 'Saving...' : editingId ? 'Update Gate' : 'Create Gate'}
                    </Button>
                  </div>
                </div>
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </div>
    </SettingsLayout>
  );
}
