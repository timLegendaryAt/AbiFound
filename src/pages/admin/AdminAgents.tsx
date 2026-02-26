import { useState, useEffect } from 'react';
import { SettingsLayout } from '@/components/SettingsLayout';
import { adminSections } from '@/config/adminSections';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Workflow, MessageSquare, Zap, Calendar, ChevronRight, ChevronLeft, ExternalLink, Settings2, Wrench, Loader2, Trash2, Sparkles, ArrowRight, Mail, Bot, Clock, AlertCircle, GitBranch, Info, Cpu, Radio } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCalendarSettings } from '@/hooks/useCalendarSettings';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { WorkflowRunsTab } from '@/components/admin/WorkflowRunsTab';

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

const DEFAULT_SYSTEM_PROMPT = `You are a scheduling agent. Your job is to find the best 1-3 meeting time slots based on the user's availability, existing calendar events, upcoming tasks, and preferences.

Current date/time: {{currentDateTime}}
Timezone: {{timezone}}
Default meeting duration: {{defaultDuration}} minutes

Contact to meet with:
- Name: {{contactName}}
- Company: {{contactCompany}}
- Email: {{contactEmail}}
- Type: {{contactType}}

User's weekly availability:
{{availability}}

Existing calendar events (busy blocks):
{{busyBlocks}}

Upcoming tasks with due dates:
{{tasks}}

{{customPreferences}}
{{customInstruction}}
{{emailContext}}

IMPORTANT: Return your response as a brief natural language summary, followed by a JSON block wrapped in <slots> tags containing 1-3 proposed meeting slots. Each slot must have start_at (ISO 8601), end_at (ISO 8601), and label (human-readable description).

Example:
Based on your availability, I recommend the following times:

<slots>
[{"start_at": "2025-02-12T10:00:00-05:00", "end_at": "2025-02-12T10:30:00-05:00", "label": "Wed Feb 12, 10:00 AM (30 min)"}]
</slots>

Find times that don't conflict with existing events and respect the user's preferences. Prefer times during their availability windows.`;

const TEMPLATE_VARIABLES = [
  { name: '{{currentDateTime}}', desc: 'Current date/time in the user\'s timezone' },
  { name: '{{timezone}}', desc: 'User\'s configured timezone' },
  { name: '{{defaultDuration}}', desc: 'Default meeting duration in minutes' },
  { name: '{{contactName}}', desc: 'Contact\'s name' },
  { name: '{{contactCompany}}', desc: 'Contact\'s company' },
  { name: '{{contactEmail}}', desc: 'Contact\'s email' },
  { name: '{{contactType}}', desc: 'Contact\'s relationship type' },
  { name: '{{availability}}', desc: 'Weekly availability slots' },
  { name: '{{busyBlocks}}', desc: 'Existing calendar events' },
  { name: '{{tasks}}', desc: 'Upcoming tasks with due dates' },
  { name: '{{customPreferences}}', desc: 'User\'s meeting preferences' },
  { name: '{{customInstruction}}', desc: 'Per-meeting custom instruction' },
  { name: '{{emailContext}}', desc: 'Email thread context (if triggered by email)' },
];

const CONFIG_KEYS = [
  'scheduling_custom_preferences',
  'scheduling_agent_model',
  'scheduling_agent_system_prompt',
  'scheduling_agent_max_tokens',
  'scheduling_agent_temperature',
] as const;

type PlannerLog = {
  id: string;
  trigger_source: string;
  plan_summary: string | null;
  step_count: number;
  duration_ms: number | null;
  error: string | null;
  created_at: string;
};

type AgentTabType = 'agents' | 'orchestrator' | 'workflows';
type ToolConfigSection = 'info' | 'agent' | 'channels';

export default function AdminAgents() {
  const { company } = useAuth();
  const { settings, isLoading } = useCalendarSettings();
  const [activeTab, setActiveTab] = useState<AgentTabType>('agents');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [meetingPreferences, setMeetingPreferences] = useState('');
  const [model, setModel] = useState('google/gemini-3-flash-preview');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [maxTokens, setMaxTokens] = useState('');
  const [temperature, setTemperature] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [configLoaded, setConfigLoaded] = useState(false);

  // Orchestrator Tools state
  const [orchestratorTools, setOrchestratorTools] = useState<any[]>([]);
  const [toolsLoading, setToolsLoading] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isAddToolOpen, setIsAddToolOpen] = useState(false);
  const [toolConfigOpen, setToolConfigOpen] = useState<any | null>(null);
  const [toolAgentModel, setToolAgentModel] = useState('');
  const [toolAgentPrompt, setToolAgentPrompt] = useState('');
  const [toolAgentTemp, setToolAgentTemp] = useState('');
  const [isSavingToolConfig, setIsSavingToolConfig] = useState(false);
  // Channel Overrides state
  const [channelTab, setChannelTab] = useState<'email' | 'chat'>('email');
  const [channelPrompts, setChannelPrompts] = useState<Record<string, any>>({});
  const [toolConfigSection, setToolConfigSection] = useState<ToolConfigSection>('info');
  const [isSavingChannel, setIsSavingChannel] = useState(false);
  const [newTool, setNewTool] = useState({
    name: '',
    description: '',
    edge_function: '',
    approval_required: false,
    examples: '',
    disambiguation: '',
    agent_model: '',
  });

  // Orchestrator stats
  const [plannerLogs, setPlannerLogs] = useState<PlannerLog[]>([]);
  const [plannerLogsLoading, setPlannerLogsLoading] = useState(false);
  const [workflowRunsCount, setWorkflowRunsCount] = useState<number | null>(null);

  useEffect(() => {
    if (!company?.id) return;
    (async () => {
      const { data } = await supabase
        .from('company_settings')
        .select('key, value')
        .eq('company_id', company.id)
        .in('key', [...CONFIG_KEYS]);

      const map: Record<string, string> = {};
      (data || []).forEach((row) => {
        if (row.value) map[row.key] = row.value;
      });

      setMeetingPreferences(map.scheduling_custom_preferences || '');
      setModel(map.scheduling_agent_model || 'google/gemini-3-flash-preview');
      setSystemPrompt(map.scheduling_agent_system_prompt || '');
      setMaxTokens(map.scheduling_agent_max_tokens || '');
      setTemperature(map.scheduling_agent_temperature || '');
      setConfigLoaded(true);
    })();
  }, [company?.id]);

  const fetchOrchestratorTools = async () => {
    if (!company?.id) return;
    setToolsLoading(true);
    const { data } = await supabase
      .from('orchestrator_tools' as any)
      .select('*')
      .eq('company_id', company.id)
      .order('sort_order');
    setOrchestratorTools(data || []);
    setToolsLoading(false);
  };

  useEffect(() => {
    fetchOrchestratorTools();
  }, [company?.id]);

  // Fetch planner logs and workflow runs count
  useEffect(() => {
    if (!company?.id) return;
    (async () => {
      setPlannerLogsLoading(true);
      const { data } = await supabase
        .from('workflow_planner_logs')
        .select('id, trigger_source, plan_summary, step_count, duration_ms, error, created_at')
        .eq('company_id', company.id)
        .order('created_at', { ascending: false })
        .limit(10);
      setPlannerLogs((data as PlannerLog[]) || []);
      setPlannerLogsLoading(false);
    })();

    (async () => {
      const { count } = await supabase
        .from('workflow_runs' as any)
        .select('id', { count: 'exact', head: true })
        .eq('company_id', company.id);
      setWorkflowRunsCount(count ?? 0);
    })();
  }, [company?.id]);

  const handleSeedDefaultTools = async () => {
    if (!company?.id) return;
    setIsSeeding(true);
    try {
      const defaults = [
        {
          name: 'scheduling-agent',
          description: 'Schedules or proposes meeting times with one or more participants.',
          edge_function: 'scheduling-agent',
          input_schema: { participants: 'array of names or emails', duration_minutes: 'optional', context: 'meeting context', date_hint: 'preferred date/time' },
          output_schema: { slots: 'proposed time slots', event_id: 'calendar event id if booked' },
          approval_required: false,
          sort_order: 1,
        },
        {
          name: 'send-external-message',
          description: 'Sends an email or message to an external contact.',
          edge_function: 'send-external-message',
          input_schema: { to: 'recipient email', subject: 'email subject', body: 'email body', contact_name: 'optional' },
          output_schema: { sent: 'boolean', message_id: 'sent message id' },
          approval_required: true,
          sort_order: 2,
        },
        {
          name: 'abi-chat',
          description: 'General-purpose AI assistant for answering questions, drafting content, summarizing.',
          edge_function: 'abi-chat',
          input_schema: { messages: 'conversation history', system_prompt_override: 'optional' },
          output_schema: { response: 'AI text response' },
          approval_required: false,
          sort_order: 3,
        },
      ];

      for (const tool of defaults) {
        const { error } = await (supabase as any)
          .from('orchestrator_tools')
          .upsert({ company_id: company.id, ...tool }, { onConflict: 'company_id,name' });
        if (error) throw error;
      }
      toast.success('Default tools seeded successfully');
      await fetchOrchestratorTools();
    } catch (err) {
      console.error('Error seeding tools:', err);
      toast.error('Failed to seed default tools');
    } finally {
      setIsSeeding(false);
    }
  };

  const handleAddTool = async () => {
    if (!company?.id || !newTool.name || !newTool.edge_function) return;
    try {
      const { error } = await (supabase as any)
        .from('orchestrator_tools')
        .insert({
          company_id: company.id,
          name: newTool.name,
          description: newTool.description,
          edge_function: newTool.edge_function,
          input_schema: {},
          output_schema: {},
          approval_required: newTool.approval_required,
          is_active: true,
          examples: newTool.examples || null,
          disambiguation: newTool.disambiguation || null,
          agent_model: newTool.agent_model || null,
        });
      if (error) throw error;
      toast.success('Tool added');
      setNewTool({ name: '', description: '', edge_function: '', approval_required: false, examples: '', disambiguation: '', agent_model: '' });
      setIsAddToolOpen(false);
      await fetchOrchestratorTools();
    } catch (err) {
      console.error('Error adding tool:', err);
      toast.error('Failed to add tool');
    }
  };

  const openToolConfig = (tool: any, section?: ToolConfigSection) => {
    setToolConfigOpen(tool);
    setToolAgentModel(tool.agent_model || '');
    setToolAgentPrompt(tool.agent_system_prompt || '');
    setToolAgentTemp(tool.agent_temperature || '');
    setChannelPrompts(tool.channel_prompts || {});
    setChannelTab('email');
    setToolConfigSection(section || 'info');
  };

  const handleSaveChannelPrompts = async () => {
    if (!toolConfigOpen) return;
    setIsSavingChannel(true);
    try {
      const { error } = await (supabase as any)
        .from('orchestrator_tools')
        .update({ channel_prompts: channelPrompts })
        .eq('id', toolConfigOpen.id);
      if (error) throw error;
      toast.success('Channel overrides saved');
      await fetchOrchestratorTools();
    } catch (err) {
      console.error('Error saving channel prompts:', err);
      toast.error('Failed to save channel overrides');
    } finally {
      setIsSavingChannel(false);
    }
  };

  const updateChannelField = (channel: string, field: string, value: any) => {
    setChannelPrompts(prev => ({
      ...prev,
      [channel]: { ...(prev[channel] || {}), [field]: value },
    }));
  };

  const toggleContextFilter = (channel: string, filter: string) => {
    setChannelPrompts(prev => {
      const current = prev[channel]?.context_filters || [];
      const parsed = Array.isArray(current) ? current : (typeof current === 'string' ? JSON.parse(current) : []);
      const next = parsed.includes(filter) ? parsed.filter((f: string) => f !== filter) : [...parsed, filter];
      return { ...prev, [channel]: { ...(prev[channel] || {}), context_filters: next } };
    });
  };

  const handleSaveToolConfig = async () => {
    if (!toolConfigOpen) return;
    setIsSavingToolConfig(true);
    try {
      const { error } = await (supabase as any)
        .from('orchestrator_tools')
        .update({
          agent_model: toolAgentModel || null,
          agent_system_prompt: toolAgentPrompt || null,
          agent_temperature: toolAgentTemp || null,
        })
        .eq('id', toolConfigOpen.id);
      if (error) throw error;
      toast.success('Tool agent configuration saved');
      setToolConfigOpen(null);
      await fetchOrchestratorTools();
    } catch (err) {
      console.error('Error saving tool config:', err);
      toast.error('Failed to save tool configuration');
    } finally {
      setIsSavingToolConfig(false);
    }
  };

  const handleDeleteTool = async (toolId: string) => {
    try {
      const { error } = await (supabase as any)
        .from('orchestrator_tools')
        .delete()
        .eq('id', toolId);
      if (error) throw error;
      toast.success('Tool deleted');
      await fetchOrchestratorTools();
    } catch (err) {
      console.error('Error deleting tool:', err);
      toast.error('Failed to delete tool');
    }
  };

  const handleToggleToolActive = async (toolId: string, isActive: boolean) => {
    try {
      const { error } = await (supabase as any)
        .from('orchestrator_tools')
        .update({ is_active: isActive })
        .eq('id', toolId);
      if (error) throw error;
      await fetchOrchestratorTools();
    } catch (err) {
      console.error('Error toggling tool:', err);
    }
  };

  const handleSavePreferences = async () => {
    if (!company?.id) return;
    setIsSaving(true);
    try {
      const { error } = await supabase.from('company_settings').upsert({
        company_id: company.id,
        key: 'scheduling_custom_preferences',
        value: meetingPreferences,
      }, { onConflict: 'company_id,key' });
      if (error) throw error;
      toast.success('Meeting preferences saved');
    } catch (err) {
      console.error('Error saving meeting preferences:', err);
      toast.error('Failed to save meeting preferences');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!company?.id) return;
    setIsSavingConfig(true);
    try {
      const entries = [
        { key: 'scheduling_agent_model', value: model },
        { key: 'scheduling_agent_system_prompt', value: systemPrompt },
        { key: 'scheduling_agent_max_tokens', value: maxTokens },
        { key: 'scheduling_agent_temperature', value: temperature },
      ];

      for (const entry of entries) {
        const { error } = await supabase.from('company_settings').upsert({
          company_id: company.id,
          key: entry.key,
          value: entry.value || null,
        }, { onConflict: 'company_id,key' });
        if (error) throw error;
      }

      toast.success('Agent configuration saved');
    } catch (err) {
      console.error('Error saving agent config:', err);
      toast.error('Failed to save agent configuration');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const timezoneLabel = settings.calendar_timezone.replace(/_/g, ' ').replace(/\//g, ' / ');
  const durationLabel = `${settings.calendar_default_duration} minutes`;
  const modelLabel = SUPPORTED_MODELS.find((m) => m.value === model)?.label || model;
  const activeToolsCount = orchestratorTools.filter((t) => t.is_active).length;

  const tabClass = (tab: AgentTabType) =>
    cn(
      'text-sm transition-colors cursor-pointer hover:text-foreground',
      activeTab === tab
        ? 'text-foreground font-semibold'
        : 'text-muted-foreground font-normal'
    );

  const TOOL_CONFIG_SECTIONS: { key: ToolConfigSection; label: string; icon: React.ElementType }[] = [
    { key: 'info', label: 'Tool Info', icon: Info },
    { key: 'agent', label: 'Agent Config', icon: Cpu },
    { key: 'channels', label: 'Channel Overrides', icon: Radio },
  ];

  // If a tool config is open, render full-page tool config view
  if (toolConfigOpen) {
    return (
      <SettingsLayout sections={adminSections} fullHeight>
        <div className="flex h-full">
          {/* Tool Config Sidebar */}
          <div className="w-56 border-r bg-muted/30 flex flex-col shrink-0">
            <div className="p-4 border-b">
              <button
                onClick={() => setToolConfigOpen(null)}
                className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3"
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 shrink-0">
                  <Settings2 className="h-4 w-4 text-primary" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold truncate">{toolConfigOpen.name}</h2>
                  <p className="text-[11px] text-muted-foreground truncate">{toolConfigOpen.edge_function}</p>
                </div>
              </div>
            </div>
            <nav className="flex-1 p-2 space-y-0.5">
              {TOOL_CONFIG_SECTIONS.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => setToolConfigSection(key)}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors',
                    toolConfigSection === key
                      ? 'bg-primary/10 text-foreground font-medium'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </nav>
          </div>

          {/* Tool Config Content */}
          <div className="flex-1 overflow-auto">
            <ScrollArea className="h-full">
              <div className="max-w-2xl p-6 space-y-6">
                {toolConfigSection === 'info' && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold">Tool Information</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Edge Function</Label>
                        <p className="text-sm font-mono">{toolConfigOpen.edge_function}</p>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Approval Required</Label>
                        <p className="text-sm">{toolConfigOpen.approval_required ? 'Yes' : 'No'}</p>
                      </div>
                    </div>
                    {toolConfigOpen.description && (
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Description</Label>
                        <p className="text-sm text-muted-foreground">{toolConfigOpen.description}</p>
                      </div>
                    )}
                    {toolConfigOpen.input_schema && typeof toolConfigOpen.input_schema === 'object' && Object.keys(toolConfigOpen.input_schema).length > 0 && (
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Input Schema</Label>
                        <div className="rounded-md border p-3 text-xs space-y-1">
                          {Object.entries(toolConfigOpen.input_schema).map(([key, desc]) => (
                            <div key={key} className="flex gap-2">
                              <code className="font-mono text-primary whitespace-nowrap">{key}</code>
                              <span className="text-muted-foreground">— {String(desc)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {toolConfigOpen.output_schema && typeof toolConfigOpen.output_schema === 'object' && Object.keys(toolConfigOpen.output_schema).length > 0 && (
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Output Schema</Label>
                        <div className="rounded-md border p-3 text-xs space-y-1">
                          {Object.entries(toolConfigOpen.output_schema).map(([key, desc]) => (
                            <div key={key} className="flex gap-2">
                              <code className="font-mono text-primary whitespace-nowrap">{key}</code>
                              <span className="text-muted-foreground">— {String(desc)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {toolConfigOpen.disambiguation && (
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Disambiguation</Label>
                        <p className="text-xs text-muted-foreground italic">{toolConfigOpen.disambiguation}</p>
                      </div>
                    )}
                    {toolConfigOpen.examples && (
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Examples</Label>
                        <div className="rounded-md border p-2 text-xs space-y-0.5">
                          {toolConfigOpen.examples.split('\n').filter(Boolean).map((ex: string, i: number) => (
                            <p key={i} className="text-muted-foreground">• {ex}</p>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {toolConfigSection === 'agent' && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold">Agent Configuration</h3>

                    <div className="space-y-2">
                      <Label>Model</Label>
                      <Select value={toolAgentModel || 'default'} onValueChange={(v) => setToolAgentModel(v === 'default' ? '' : v)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Default (flash-lite)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="default">Default (gemini-2.5-flash-lite)</SelectItem>
                          {SUPPORTED_MODELS.map((m) => (
                            <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">The AI model used for extracting inputs from the raw user message.</p>
                    </div>

                    <div className="space-y-2">
                      <Label>System Prompt</Label>
                      <Textarea
                        placeholder={`You are an input extraction agent for the ${toolConfigOpen?.name || 'tool'}. Given a user message and their context, extract the required inputs: ${toolConfigOpen?.input_schema ? Object.keys(toolConfigOpen.input_schema).join(', ') : '...'}`}
                        value={toolAgentPrompt}
                        onChange={(e) => setToolAgentPrompt(e.target.value)}
                        rows={12}
                        className="font-mono text-xs"
                      />
                      <p className="text-xs text-muted-foreground">Custom extraction prompt. Leave empty for the built-in default.</p>
                    </div>

                    <div className="space-y-2">
                      <Label>Temperature</Label>
                      <Input
                        type="number"
                        min="0"
                        max="2"
                        step="0.1"
                        placeholder="Default (model decides)"
                        value={toolAgentTemp}
                        onChange={(e) => setToolAgentTemp(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground">0 = deterministic, 2 = creative.</p>
                    </div>

                    <Button size="sm" onClick={handleSaveToolConfig} disabled={isSavingToolConfig}>
                      {isSavingToolConfig ? 'Saving...' : 'Save Agent Config'}
                    </Button>
                  </div>
                )}

                {toolConfigSection === 'channels' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-lg font-semibold">Channel Overrides</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        Configure channel-specific behavior. The executor injects these overrides when a request arrives from that channel.
                      </p>
                    </div>

                    <div className="flex items-center gap-1 border-b">
                      {(['email', 'chat'] as const).map(tab => (
                        <button
                          key={tab}
                          onClick={() => setChannelTab(tab)}
                          className={cn(
                            'px-3 py-1.5 text-xs font-medium transition-colors border-b-2 -mb-px',
                            channelTab === tab
                              ? 'border-primary text-foreground'
                              : 'border-transparent text-muted-foreground hover:text-foreground'
                          )}
                        >
                          {tab === 'email' ? <Mail className="h-3 w-3 inline mr-1" /> : <MessageSquare className="h-3 w-3 inline mr-1" />}
                          {tab.charAt(0).toUpperCase() + tab.slice(1)}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-3">
                      <div className="space-y-2">
                        <Label className="text-xs">System Prompt Prepend</Label>
                        <Textarea
                          placeholder="Instructions prepended to the system prompt for this channel..."
                          value={channelPrompts[channelTab]?.system_prompt_prepend || ''}
                          onChange={(e) => updateChannelField(channelTab, 'system_prompt_prepend', e.target.value)}
                          rows={8}
                          className="font-mono text-xs"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label className="text-xs">Participant Source</Label>
                        <Select
                          value={channelPrompts[channelTab]?.participant_source || 'default'}
                          onValueChange={(v) => updateChannelField(channelTab, 'participant_source', v === 'default' ? undefined : v)}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="default">Default</SelectItem>
                            <SelectItem value="email_headers">Email Headers (To/CC/From)</SelectItem>
                            <SelectItem value="explicit_names">Explicit Names</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-xs">Context Filters</Label>
                        <div className="flex flex-col gap-2">
                          {['strip_relationships', 'split_quoted_replies'].map(filter => {
                            const filters = channelPrompts[channelTab]?.context_filters || [];
                            const parsed = Array.isArray(filters) ? filters : (typeof filters === 'string' ? JSON.parse(filters) : []);
                            const isChecked = parsed.includes(filter);
                            return (
                              <label key={filter} className="flex items-center gap-2 text-xs">
                                <Switch
                                  checked={isChecked}
                                  onCheckedChange={() => toggleContextFilter(channelTab, filter)}
                                />
                                <span className="font-mono">{filter}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <Button size="sm" onClick={handleSaveChannelPrompts} disabled={isSavingChannel}>
                      {isSavingChannel ? 'Saving...' : 'Save Channel Overrides'}
                    </Button>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </SettingsLayout>
    );
  }

  return (
    <SettingsLayout sections={adminSections}>
      <div className="space-y-6">
        <div className="flex items-baseline gap-6">
          <h1 className="text-3xl font-bold">Agents</h1>
          <nav className="flex items-center gap-2 text-sm">
            <button className={tabClass('agents')} onClick={() => setActiveTab('agents')}>Agents</button>
            <span className="text-muted-foreground">/</span>
            <button className={tabClass('orchestrator')} onClick={() => setActiveTab('orchestrator')}>Orchestrator</button>
            <span className="text-muted-foreground">/</span>
            <button className={tabClass('workflows')} onClick={() => setActiveTab('workflows')}>Workflows</button>
          </nav>
        </div>

        <div className="mt-6">
          {activeTab === 'agents' && (
            <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <Card
                className="cursor-pointer transition-colors hover:bg-muted/50"
                onClick={() => setIsDialogOpen(true)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      <Calendar className="h-5 w-5 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-base">Scheduling Agent</CardTitle>
                        <Badge variant="secondary" className="text-xs bg-green-500/10 text-green-600 border-green-500/20">Active</Badge>
                      </div>
                      <CardDescription className="line-clamp-1">Meeting scheduling & calendar coordination</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-xs text-muted-foreground">{modelLabel}</p>
                </CardContent>
              </Card>
            </div>
            </div>
          )}

          {activeTab === 'orchestrator' && (
            <div className="space-y-6">

            {/* Pipeline Overview */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Pipeline Overview</CardTitle>
                <CardDescription>Unified orchestrator pipeline for all AI-powered actions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 flex-wrap text-sm">
                  <div className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 bg-muted/50">
                    <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Chat</span>
                  </div>
                  <span className="text-muted-foreground">/</span>
                  <div className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 bg-muted/50">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Email</span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <div className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 bg-primary/10 border-primary/20">
                    <Bot className="h-3.5 w-3.5 text-primary" />
                    <span className="font-medium">Planner</span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <div className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 bg-primary/10 border-primary/20">
                    <Workflow className="h-3.5 w-3.5 text-primary" />
                    <span className="font-medium">Executor</span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <div className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 bg-primary/10 border-primary/20">
                    <Zap className="h-3.5 w-3.5 text-primary" />
                    <span className="font-medium">Tools</span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t">
                  <div>
                    <p className="text-xs text-muted-foreground">Planner Model</p>
                    <p className="text-sm font-medium">gemini-2.5-pro</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Active Tools</p>
                    <p className="text-sm font-medium">{activeToolsCount}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total Workflow Runs</p>
                    <p className="text-sm font-medium">{workflowRunsCount ?? '–'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Pipeline Components */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm">Workflow Planner</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground space-y-1">
                  <p>Model: <span className="font-medium text-foreground">gemini-2.5-pro</span></p>
                  <p>Routing + conversation detection</p>
                  <p>Planner invocations: <span className="font-medium text-foreground">{plannerLogs.length > 0 ? `${plannerLogs.length}+` : '0'}</span></p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <Workflow className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm">Workflow Executor</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground space-y-1">
                  <p>Generic execution loop</p>
                  <p>Handles wait-for-response, step dependencies</p>
                  <p>Output resolution & error handling</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm">Input Sources</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground space-y-1">
                  <p>Chat: <span className="font-medium text-foreground">useAbiChat → workflow-planner</span></p>
                  <p>Email: <span className="font-medium text-foreground">receive-inbound-email → workflow-planner</span></p>
                  <p>Both feed into the same unified pipeline</p>
                </CardContent>
              </Card>
            </div>

            {/* Recent Planner Logs */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold">Recent Planner Logs</h3>
              </div>
              {plannerLogsLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading...
                </div>
              ) : plannerLogs.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">No planner logs yet.</p>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[80px]">Source</TableHead>
                        <TableHead>Summary</TableHead>
                        <TableHead className="w-[60px] text-right">Steps</TableHead>
                        <TableHead className="w-[80px] text-right">Duration</TableHead>
                        <TableHead className="w-[100px] text-right">When</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {plannerLogs.slice(0, 5).map((log) => (
                        <TableRow key={log.id}>
                          <TableCell>
                            <Badge variant="outline" className="text-xs font-normal">
                              {log.trigger_source === 'email' ? <Mail className="h-3 w-3 mr-1" /> : <MessageSquare className="h-3 w-3 mr-1" />}
                              {log.trigger_source}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs max-w-[200px] truncate">
                            {log.error ? (
                              <span className="text-destructive flex items-center gap-1">
                                <AlertCircle className="h-3 w-3" /> {log.error}
                              </span>
                            ) : (
                              log.plan_summary || '–'
                            )}
                          </TableCell>
                          <TableCell className="text-right text-xs">{log.step_count}</TableCell>
                          <TableCell className="text-right text-xs text-muted-foreground">
                            {log.duration_ms ? `${(log.duration_ms / 1000).toFixed(1)}s` : '–'}
                          </TableCell>
                          <TableCell className="text-right text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>

            {/* Registered Tools */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wrench className="h-5 w-5 text-primary" />
                  <div>
                    <h2 className="text-sm font-semibold">Registered Tools</h2>
                    <p className="text-xs text-muted-foreground">Tools available to the workflow planner</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleSeedDefaultTools} disabled={isSeeding}>
                    {isSeeding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                    Seed Defaults
                  </Button>
                  <Button size="sm" onClick={() => setIsAddToolOpen(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add Tool
                  </Button>
                </div>
              </div>

              {toolsLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading tools...
                </div>
              ) : orchestratorTools.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-10 text-center gap-3">
                    <Wrench className="h-8 w-8 text-muted-foreground/50" />
                    <div>
                      <p className="text-sm font-medium">No orchestrator tools configured</p>
                      <p className="text-xs text-muted-foreground mt-1">Seed default tools to enable the workflow planner</p>
                    </div>
                    <Button size="sm" onClick={handleSeedDefaultTools} disabled={isSeeding}>
                      {isSeeding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                      Seed Default Tools
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-3">
                  {orchestratorTools.map((tool) => {
                    const inputKeys = tool.input_schema && typeof tool.input_schema === 'object' ? Object.keys(tool.input_schema) : [];
                    const examplesList = tool.examples ? tool.examples.split('\n').filter(Boolean) : [];
                    const modelShort = tool.agent_model ? tool.agent_model.split('/').pop() : null;
                    return (
                    <Card key={tool.id}>
                      <CardContent className="flex items-start justify-between gap-4 p-4">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 shrink-0 mt-0.5">
                            <Zap className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold">{tool.name}</span>
                              <Badge variant="outline" className="text-xs font-mono">{tool.edge_function}</Badge>
                              {tool.approval_required && (
                                <Badge variant="secondary" className="text-xs">Requires approval</Badge>
                              )}
                              {modelShort && (
                                <Badge variant="outline" className="text-xs bg-primary/5 text-primary border-primary/20">{modelShort}</Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{tool.description}</p>
                            {inputKeys.length > 0 && (
                              <div className="flex gap-1 mt-1.5 flex-wrap">
                                {inputKeys.slice(0, 6).map((key) => (
                                  <span key={key} className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">{key}</span>
                                ))}
                                {inputKeys.length > 6 && <span className="text-[10px] text-muted-foreground">+{inputKeys.length - 6}</span>}
                              </div>
                            )}
                            {examplesList.length > 0 && (
                              <p className="text-[11px] text-muted-foreground mt-1 italic line-clamp-1">
                                e.g. {examplesList.slice(0, 3).join(' | ')}
                              </p>
                            )}
                            {tool.disambiguation && (
                              <p className="text-[11px] text-muted-foreground mt-0.5 italic truncate max-w-[300px]">
                                ⚖ {tool.disambiguation}
                              </p>
                            )}
                            {tool.channel_prompts && Object.keys(tool.channel_prompts).some((k: string) =>
                              (tool.channel_prompts as any)[k]?.system_prompt_prepend
                            ) && (
                              <div className="flex gap-1 mt-1">
                                {(tool.channel_prompts as any)?.email?.system_prompt_prepend && (
                                  <Badge variant="outline" className="text-[10px] cursor-pointer hover:bg-accent"
                                    onClick={(e) => { e.stopPropagation(); openToolConfig(tool, 'channels'); setChannelTab('email'); }}>
                                    <Mail className="h-2.5 w-2.5 mr-0.5" /> Email
                                  </Badge>
                                )}
                                {(tool.channel_prompts as any)?.chat?.system_prompt_prepend && (
                                  <Badge variant="outline" className="text-[10px] cursor-pointer hover:bg-accent"
                                    onClick={(e) => { e.stopPropagation(); openToolConfig(tool, 'channels'); setChannelTab('chat'); }}>
                                    <MessageSquare className="h-2.5 w-2.5 mr-0.5" /> Chat
                                  </Badge>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            onClick={() => openToolConfig(tool)}
                          >
                            <Settings2 className="h-4 w-4" />
                          </Button>
                          <div className="flex items-center gap-2">
                            <Label className="text-xs text-muted-foreground">Active</Label>
                            <Switch
                              checked={tool.is_active}
                              onCheckedChange={(v) => handleToggleToolActive(tool.id, v)}
                            />
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => handleDeleteTool(tool.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                    );
                  })}
                </div>
              )}
            </div>
            </div>
          )}

          {activeTab === 'workflows' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <GitBranch className="h-5 w-5" />
                  Workflow Monitor
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Live audit log of every workflow planned and executed by Abi through the intent pipeline.
                </p>
              </div>
              <WorkflowRunsTab />
            </div>
          )}
        </div>

        {/* Scheduling Agent Config Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] p-0">
            <DialogHeader className="px-6 pt-6 pb-0">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Calendar className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <DialogTitle>Scheduling Agent</DialogTitle>
                  <DialogDescription>Configure meeting scheduling, availability, and calendar coordination</DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <ScrollArea className="max-h-[calc(85vh-120px)]">
              <div className="space-y-6 px-6 pb-6 pt-4">
                {isLoading || !configLoaded ? (
                  <div className="text-sm text-muted-foreground">Loading configuration...</div>
                ) : (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Timezone</Label>
                        <p className="text-sm font-medium">{timezoneLabel}</p>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Default Duration</Label>
                        <p className="text-sm font-medium">{durationLabel}</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>Meeting Preferences</Label>
                      <p className="text-xs text-muted-foreground">
                        The scheduling agent uses these preferences when finding the best meeting times.
                      </p>
                      <Textarea
                        placeholder="e.g. Prefer morning meetings, no meetings on Fridays, 30-min max for first meetings..."
                        value={meetingPreferences}
                        onChange={(e) => setMeetingPreferences(e.target.value)}
                        rows={3}
                      />
                      <Button size="sm" onClick={handleSavePreferences} disabled={isSaving}>
                        {isSaving ? 'Saving...' : 'Save Preferences'}
                      </Button>
                    </div>

                    <div className="space-y-4 border-t pt-6">
                      <div className="flex items-center gap-2">
                        <Settings2 className="h-4 w-4 text-muted-foreground" />
                        <Label className="text-base font-semibold">Agent Configuration</Label>
                      </div>

                      <div className="space-y-2">
                        <Label>Model</Label>
                        <Select value={model} onValueChange={setModel}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {SUPPORTED_MODELS.map((m) => (
                              <SelectItem key={m.value} value={m.value}>
                                {m.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label>Temperature</Label>
                          <Input
                            type="number"
                            min="0"
                            max="2"
                            step="0.1"
                            placeholder="Default (model decides)"
                            value={temperature}
                            onChange={(e) => setTemperature(e.target.value)}
                          />
                          <p className="text-xs text-muted-foreground">0 = deterministic, 2 = creative.</p>
                        </div>
                        <div className="space-y-2">
                          <Label>Max Tokens</Label>
                          <Input
                            type="number"
                            min="1"
                            step="1"
                            placeholder="No limit"
                            value={maxTokens}
                            onChange={(e) => setMaxTokens(e.target.value)}
                          />
                          <p className="text-xs text-muted-foreground">Maximum response tokens.</p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>System Prompt</Label>
                        <p className="text-xs text-muted-foreground">
                          Customize the agent's system prompt. Leave empty to use the default.
                        </p>
                        <Textarea
                          placeholder={DEFAULT_SYSTEM_PROMPT}
                          value={systemPrompt}
                          onChange={(e) => setSystemPrompt(e.target.value)}
                          rows={12}
                          className="font-mono text-xs"
                        />
                        <Collapsible>
                          <CollapsibleTrigger asChild>
                            <Button variant="ghost" size="sm" className="text-xs text-muted-foreground">
                              <ChevronRight className="mr-1 h-3 w-3" />
                              Available template variables
                            </Button>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <div className="mt-2 rounded-md border p-3 text-xs space-y-1">
                              {TEMPLATE_VARIABLES.map((v) => (
                                <div key={v.name} className="flex gap-2">
                                  <code className="font-mono text-primary whitespace-nowrap">{v.name}</code>
                                  <span className="text-muted-foreground">— {v.desc}</span>
                                </div>
                              ))}
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      </div>

                      <Button size="sm" onClick={handleSaveConfig} disabled={isSavingConfig}>
                        {isSavingConfig ? 'Saving...' : 'Save Configuration'}
                      </Button>
                    </div>

                    <div className="pt-2 border-t">
                      <Link to="/settings/calendar" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
                        <ExternalLink className="h-3.5 w-3.5" />
                        Configure availability & calendar settings
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>

        {/* Add Tool Dialog */}
        <Dialog open={isAddToolOpen} onOpenChange={setIsAddToolOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add Orchestrator Tool</DialogTitle>
              <DialogDescription>Define a new tool the workflow planner can use</DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[70vh]">
            <div className="space-y-4 pt-2 pr-2">
              <div className="space-y-2">
                <Label>Tool Name</Label>
                <Input
                  placeholder="e.g. scheduling-agent"
                  value={newTool.name}
                  onChange={(e) => setNewTool(t => ({ ...t, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  placeholder="Describe what this tool does and when to use it..."
                  value={newTool.description}
                  onChange={(e) => setNewTool(t => ({ ...t, description: e.target.value }))}
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label>Edge Function Name</Label>
                <Input
                  placeholder="e.g. scheduling-agent"
                  value={newTool.edge_function}
                  onChange={(e) => setNewTool(t => ({ ...t, edge_function: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">The exact edge function name that will be invoked</p>
              </div>
              <div className="space-y-2">
                <Label>Examples</Label>
                <Textarea
                  placeholder="One example per line, e.g.&#10;Schedule a meeting with John tomorrow&#10;Book a 1-hour call with Sarah next week"
                  value={newTool.examples}
                  onChange={(e) => setNewTool(t => ({ ...t, examples: e.target.value }))}
                  rows={3}
                  className="font-mono text-xs"
                />
                <p className="text-xs text-muted-foreground">One per line. Helps the planner match user intents.</p>
              </div>
              <div className="space-y-2">
                <Label>Disambiguation Rules</Label>
                <Textarea
                  placeholder="e.g. Use this tool ONLY for scheduling, not for sending messages about meetings."
                  value={newTool.disambiguation}
                  onChange={(e) => setNewTool(t => ({ ...t, disambiguation: e.target.value }))}
                  rows={2}
                  className="text-xs"
                />
              </div>
              <div className="space-y-2">
                <Label>Agent Model</Label>
                <Select value={newTool.agent_model || 'default'} onValueChange={(v) => setNewTool(t => ({ ...t, agent_model: v === 'default' ? '' : v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Default (flash-lite)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">Default (flash-lite)</SelectItem>
                    {SUPPORTED_MODELS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  checked={newTool.approval_required}
                  onCheckedChange={(v) => setNewTool(t => ({ ...t, approval_required: v }))}
                />
                <div>
                  <Label>Requires Approval</Label>
                  <p className="text-xs text-muted-foreground">User must confirm before this tool executes</p>
                </div>
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <Button variant="outline" onClick={() => setIsAddToolOpen(false)}>Cancel</Button>
                <Button onClick={handleAddTool} disabled={!newTool.name || !newTool.edge_function}>
                  Add Tool
                </Button>
              </div>
            </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>

      </div>
    </SettingsLayout>
  );
}
