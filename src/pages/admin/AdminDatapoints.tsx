import { SettingsLayout } from '@/components/SettingsLayout';
import { adminSections } from '@/config/adminSections';
import { SSOTSchemaViewer } from '@/components/datapoints/SSOTSchemaViewer';

export default function AdminDatapoints() {
  return (
    <SettingsLayout sections={adminSections}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Data Architecture</h1>
          <p className="text-muted-foreground">
            SSOT schema from AbiCore defining domains, fields, and hierarchy
          </p>
        </div>

        <SSOTSchemaViewer />
      </div>
    </SettingsLayout>
  );
}
