import { useState } from 'react';
import { cn } from '@/lib/utils';
import { SettingsLayout } from '@/components/SettingsLayout';
import { adminSections } from '@/config/adminSections';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CircleDot, Settings2, ArrowRight, Palette, ZoomIn } from 'lucide-react';
import { DatapointManagement } from '@/components/canvas/DatapointManagement';
import { PreferencePresets } from '@/components/canvas/PreferencePresets';
import { ZoomTriggers } from '@/components/canvas/ZoomTriggers';

type TabType = 'overview' | 'datapoint-mgmt' | 'preference-presets' | 'zoom';

export default function AdminCanvasOverview() {
  const [activeTab, setActiveTab] = useState<TabType>('overview');

  const tabClass = (tab: TabType) =>
    cn(
      'text-sm transition-colors cursor-pointer hover:text-foreground',
      activeTab === tab
        ? 'text-foreground font-semibold'
        : 'text-muted-foreground font-normal'
    );

  return (
    <SettingsLayout sections={adminSections}>
      <div className="space-y-6">
        <div className="flex items-baseline gap-6">
          <h1 className="text-3xl font-bold">Canvas Overview</h1>
          <nav className="flex items-center gap-2 text-sm">
            <button
              className={tabClass('overview')}
              onClick={() => setActiveTab('overview')}
            >
              Overview
            </button>
            <span className="text-muted-foreground">/</span>
            <button
              className={tabClass('datapoint-mgmt')}
              onClick={() => setActiveTab('datapoint-mgmt')}
            >
              Datapoint Mgmt
            </button>
            <span className="text-muted-foreground">/</span>
            <button
              className={tabClass('preference-presets')}
              onClick={() => setActiveTab('preference-presets')}
            >
              Preference Presets
            </button>
            <span className="text-muted-foreground">/</span>
            <button
              className={tabClass('zoom')}
              onClick={() => setActiveTab('zoom')}
            >
              Zoom
            </button>
          </nav>
        </div>

        <div className="mt-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <p className="text-muted-foreground">
                Manage canvas configuration and datapoint visibility settings.
              </p>

              <div className="grid gap-4 md:grid-cols-2">
                <Card
                  className="cursor-pointer transition-colors hover:border-primary/50"
                  onClick={() => setActiveTab('datapoint-mgmt')}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                          <Settings2 className="h-4 w-4 text-primary" />
                        </div>
                        <CardTitle className="text-lg">Datapoint Management</CardTitle>
                      </div>
                    </div>
                    <CardDescription>
                      Control which L1 datapoints are visible across the canvas and reports.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                      <span>Configure</span>
                      <ArrowRight className="h-3 w-3" />
                    </div>
                  </CardContent>
                </Card>

                <Card
                  className="cursor-pointer transition-colors hover:border-primary/50"
                  onClick={() => window.location.href = '/admin/datapoints'}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                          <CircleDot className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <CardTitle className="text-lg">Data Architecture</CardTitle>
                      </div>
                    </div>
                    <CardDescription>
                      View the complete SSOT schema with domains, fields, and hierarchy.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                      <span>View schema</span>
                      <ArrowRight className="h-3 w-3" />
                    </div>
                  </CardContent>
                </Card>

                <Card
                  className="cursor-pointer transition-colors hover:border-primary/50"
                  onClick={() => setActiveTab('preference-presets')}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                          <Palette className="h-4 w-4 text-primary" />
                        </div>
                        <CardTitle className="text-lg">Preference Presets</CardTitle>
                      </div>
                    </div>
                    <CardDescription>
                      Set the system default visual preference preset for the canvas.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                      <span>Configure</span>
                      <ArrowRight className="h-3 w-3" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card
                className="cursor-pointer transition-colors hover:border-primary/50"
                onClick={() => setActiveTab('zoom')}
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                        <ZoomIn className="h-4 w-4 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Zoom Triggers</CardTitle>
                    </div>
                  </div>
                  <CardDescription>
                    Configure zoom-level thresholds that trigger visual transitions on the canvas.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                    <span>Configure</span>
                    <ArrowRight className="h-3 w-3" />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'datapoint-mgmt' && <DatapointManagement />}
          {activeTab === 'preference-presets' && <PreferencePresets />}
          {activeTab === 'zoom' && <ZoomTriggers />}
        </div>
      </div>
    </SettingsLayout>
  );
}
