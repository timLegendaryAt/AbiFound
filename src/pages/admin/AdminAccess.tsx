import { useState } from 'react';
import { cn } from '@/lib/utils';
import { SettingsLayout } from '@/components/SettingsLayout';
import { adminSections } from '@/config/adminSections';
import { usePageVisibility } from '@/hooks/usePageVisibility';
import { useTierDefinitions, TierDefinition } from '@/hooks/useTierDefinitions';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { LayoutDashboard, FileText, Presentation, Briefcase, ClipboardCheck, CalendarDays, Users, MessageSquare, Plus, Pencil, Trash2, Save, X, Check } from 'lucide-react';

type TabType = 'pages' | 'tiers';

const PAGE_ITEMS = [
  { key: 'canvas', label: 'Canvas', icon: LayoutDashboard },
  { key: 'report', label: 'Report', icon: FileText },
  { key: 'deck', label: 'Deck', icon: Presentation },
  { key: 'workload', label: 'Workload', icon: Briefcase },
  { key: 'diligence', label: 'Diligence', icon: ClipboardCheck },
  { key: 'calendar', label: 'Calendar', icon: CalendarDays },
  { key: 'relationships', label: 'Relationships', icon: Users },
  { key: 'messages', label: 'Messages', icon: MessageSquare },
];

const PAGE_FEATURES: Record<string, string> = {
  canvas: 'Dashboard',
  report: 'Report',
  deck: 'Pitch Deck',
  workload: 'Workload',
  diligence: 'Diligence',
  calendar: 'Calendar',
  relationships: 'Relationships',
  messages: 'Messages',
};

interface EditingTier {
  id?: string;
  tier_key: string;
  display_name: string;
  description: string;
  features: string[];
  sort_order: number;
  is_active: boolean;
  price_label: string;
  pricing_features: string[];
  cta_label: string;
  is_highlighted: boolean;
}

const emptyTier: EditingTier = {
  tier_key: '', display_name: '', description: '', features: [],
  sort_order: 0, is_active: true, price_label: '', pricing_features: [],
  cta_label: '', is_highlighted: false,
};

export default function AdminAccess() {
  const [activeTab, setActiveTab] = useState<TabType>('pages');

  const tabClass = (tab: TabType) =>
    cn(
      'text-sm transition-colors cursor-pointer hover:text-foreground',
      activeTab === tab ? 'text-foreground font-semibold' : 'text-muted-foreground font-normal'
    );

  return (
    <SettingsLayout sections={adminSections}>
      <div className="space-y-6">
        <div className="flex items-baseline gap-6">
          <h1 className="text-3xl font-bold">Access</h1>
          <nav className="flex items-center gap-2 text-sm">
            <button className={tabClass('pages')} onClick={() => setActiveTab('pages')}>Pages</button>
            <span className="text-muted-foreground">/</span>
            <button className={tabClass('tiers')} onClick={() => setActiveTab('tiers')}>Tiers</button>
          </nav>
        </div>

        <div className="mt-6">
          {activeTab === 'pages' && <PagesTab />}
          {activeTab === 'tiers' && <TiersTab />}
        </div>
      </div>
    </SettingsLayout>
  );
}

function PagesTab() {
  const { isPageVisible, togglePage, isLoading } = usePageVisibility();

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h2 className="text-lg font-semibold">Global Page Visibility</h2>
        <p className="text-sm text-muted-foreground">Control which pages are available to users. Super admins always have access.</p>
      </div>

      <div className="space-y-1">
        {PAGE_ITEMS.map(page => {
          const visible = isPageVisible(page.key);
          return (
            <div key={page.key} className="flex items-center justify-between py-3 px-4 rounded-lg hover:bg-muted/50">
              <div className="flex items-center gap-3">
                <page.icon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">{page.label}</span>
              </div>
              <Switch
                checked={visible}
                onCheckedChange={(checked) => togglePage.mutate({ pageKey: page.key, isVisible: checked })}
                disabled={isLoading || togglePage.isPending}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TiersTab() {
  const { tiers, isLoading, upsertTier, deleteTier } = useTierDefinitions();
  const [editing, setEditing] = useState<EditingTier | null>(null);
  const [newPricingFeature, setNewPricingFeature] = useState('');
  const [editingFeatureIndex, setEditingFeatureIndex] = useState<number | null>(null);
  const [editingFeatureValue, setEditingFeatureValue] = useState('');

  const startEdit = (tier: TierDefinition) => {
    setEditing({
      id: tier.id, tier_key: tier.tier_key, display_name: tier.display_name,
      description: tier.description ?? '', features: [...tier.features],
      sort_order: tier.sort_order, is_active: tier.is_active,
      price_label: tier.price_label ?? '', pricing_features: [...tier.pricing_features],
      cta_label: tier.cta_label ?? '', is_highlighted: tier.is_highlighted,
    });
  };

  const toggleFeature = (feature: string) => {
    if (!editing) return;
    setEditing(prev => {
      if (!prev) return prev;
      const has = prev.features.includes(feature);
      return { ...prev, features: has ? prev.features.filter(f => f !== feature) : [...prev.features, feature] };
    });
  };

  const addPricingFeature = () => {
    if (!editing || !newPricingFeature.trim()) return;
    setEditing(prev => prev ? { ...prev, pricing_features: [...prev.pricing_features, newPricingFeature.trim()] } : prev);
    setNewPricingFeature('');
  };

  const removePricingFeature = (index: number) => {
    if (!editing) return;
    setEditing(prev => prev ? { ...prev, pricing_features: prev.pricing_features.filter((_, i) => i !== index) } : prev);
  };

  const startEditPricingFeature = (index: number, value: string) => {
    setEditingFeatureIndex(index);
    setEditingFeatureValue(value);
  };

  const confirmEditPricingFeature = () => {
    if (!editing || editingFeatureIndex === null) return;
    setEditing(prev => {
      if (!prev) return prev;
      const updated = [...prev.pricing_features];
      updated[editingFeatureIndex] = editingFeatureValue.trim();
      return { ...prev, pricing_features: updated };
    });
    setEditingFeatureIndex(null);
    setEditingFeatureValue('');
  };

  const cancelEditPricingFeature = () => {
    setEditingFeatureIndex(null);
    setEditingFeatureValue('');
  };

  const handleSave = () => {
    if (!editing) return;
    upsertTier.mutate({
      id: editing.id, tier_key: editing.tier_key, display_name: editing.display_name,
      description: editing.description || null, features: editing.features,
      sort_order: editing.sort_order, is_active: editing.is_active,
      price_label: editing.price_label || null, pricing_features: editing.pricing_features,
      cta_label: editing.cta_label || null, is_highlighted: editing.is_highlighted,
    } as any, { onSuccess: () => setEditing(null) });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Tiers</h2>
          <p className="text-sm text-muted-foreground">Manage subscription tier definitions, features, and pricing card copy.</p>
        </div>
        <Button onClick={() => setEditing({ ...emptyTier, sort_order: tiers.length })} size="sm">
          <Plus className="h-4 w-4 mr-1" /> Add Tier
        </Button>
      </div>

      {editing && (
        <Card>
          <CardHeader><CardTitle className="text-lg">{editing.id ? 'Edit Tier' : 'New Tier'}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-sm font-medium">Tier Key</label>
                <Input value={editing.tier_key} onChange={e => setEditing(p => p ? { ...p, tier_key: e.target.value } : p)} placeholder="e.g. pro" disabled={!!editing.id} />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Display Name</label>
                <Input value={editing.display_name} onChange={e => setEditing(p => p ? { ...p, display_name: e.target.value } : p)} placeholder="e.g. Pro" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Description</label>
              <Input value={editing.description} onChange={e => setEditing(p => p ? { ...p, description: e.target.value } : p)} placeholder="Optional description" />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Page Access</label>
              <div className="space-y-1">
                {Object.entries(PAGE_FEATURES).map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-muted/50">
                    <span className="text-sm">{label}</span>
                    <Switch checked={editing.features.includes(key)} onCheckedChange={() => toggleFeature(key)} />
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t pt-4 space-y-4">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Pricing Card Copy</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Price Label</label>
                  <Input value={editing.price_label} onChange={e => setEditing(p => p ? { ...p, price_label: e.target.value } : p)} placeholder="e.g. $0/mo" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">CTA Label</label>
                  <Input value={editing.cta_label} onChange={e => setEditing(p => p ? { ...p, cta_label: e.target.value } : p)} placeholder="e.g. Get Started" />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-sm font-medium">Highlighted (Recommended)</label>
                <Switch checked={editing.is_highlighted} onCheckedChange={v => setEditing(p => p ? { ...p, is_highlighted: v } : p)} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Pricing Features (click text to edit)</label>
                <div className="space-y-1">
                  {editing.pricing_features.map((f, i) => (
                    <div key={i} className="flex items-center gap-2">
                      {editingFeatureIndex === i ? (
                        <>
                          <Input
                            value={editingFeatureValue}
                            onChange={e => setEditingFeatureValue(e.target.value)}
                            className="flex-1 h-8 text-sm"
                            autoFocus
                            onKeyDown={e => {
                              if (e.key === 'Enter') confirmEditPricingFeature();
                              if (e.key === 'Escape') cancelEditPricingFeature();
                            }}
                          />
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={confirmEditPricingFeature}>
                            <Check className="h-3 w-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={cancelEditPricingFeature}>
                            <X className="h-3 w-3" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <span
                            className="text-sm flex-1 cursor-pointer hover:text-primary transition-colors"
                            onClick={() => startEditPricingFeature(i, f)}
                          >
                            {f}
                          </span>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removePricingFeature(i)}>
                            <X className="h-3 w-3" />
                          </Button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={newPricingFeature}
                    onChange={e => setNewPricingFeature(e.target.value)}
                    placeholder="Add a bullet point"
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addPricingFeature())}
                  />
                  <Button variant="outline" size="sm" onClick={addPricingFeature}>Add</Button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-sm font-medium">Active</label>
              <Switch checked={editing.is_active} onCheckedChange={v => setEditing(p => p ? { ...p, is_active: v } : p)} />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSave} size="sm" disabled={upsertTier.isPending}>
                <Save className="h-4 w-4 mr-1" /> Save
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>
                <X className="h-4 w-4 mr-1" /> Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tier Key</TableHead>
            <TableHead>Display Name</TableHead>
            <TableHead>Pages</TableHead>
            <TableHead>Active</TableHead>
            <TableHead className="w-24">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Loading…</TableCell></TableRow>
          ) : tiers.length === 0 ? (
            <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No tiers defined</TableCell></TableRow>
          ) : tiers.map(tier => (
            <TableRow key={tier.id}>
              <TableCell className="font-mono text-sm">{tier.tier_key}</TableCell>
              <TableCell>{tier.display_name}</TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {tier.features.filter(f => f in PAGE_FEATURES).map(f => (
                    <Badge key={f} variant="secondary" className="text-xs">{PAGE_FEATURES[f]}</Badge>
                  ))}
                </div>
              </TableCell>
              <TableCell>{tier.is_active ? '✓' : '—'}</TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => startEdit(tier)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteTier.mutate(tier.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
