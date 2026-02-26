import { useState } from 'react';
import { cn } from '@/lib/utils';
import { SettingsLayout } from '@/components/SettingsLayout';
import { adminSections } from '@/config/adminSections';
import { AbiVCIntegration } from '@/components/admin/AbiVCIntegration';
import { AbiCoreIntegration } from '@/components/admin/AbiCoreIntegration';
import { ElevenLabsIntegration } from '@/components/admin/ElevenLabsIntegration';

type TabType = 'main' | 'abivc' | 'abicore';

const AdminIntegrations = () => {
  const [activeTab, setActiveTab] = useState<TabType>('main');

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
          <h1 className="text-3xl font-bold">Integrations</h1>
          <nav className="flex items-center gap-2 text-sm">
            <button
              className={tabClass('main')}
              onClick={() => setActiveTab('main')}
            >
              Main
            </button>
            <span className="text-muted-foreground">/</span>
            <button
              className={tabClass('abivc')}
              onClick={() => setActiveTab('abivc')}
            >
              AbiVC
            </button>
            <span className="text-muted-foreground">/</span>
            <button
              className={tabClass('abicore')}
              onClick={() => setActiveTab('abicore')}
            >
              AbiCore
            </button>
          </nav>
        </div>

        <div className="mt-6">
          {activeTab === 'main' && (
            <div className="space-y-4">
              <ElevenLabsIntegration />
            </div>
          )}
          {activeTab === 'abivc' && <AbiVCIntegration />}
          {activeTab === 'abicore' && <AbiCoreIntegration />}
        </div>
      </div>
    </SettingsLayout>
  );
};

export default AdminIntegrations;
