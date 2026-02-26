import { SettingsLayout } from '@/components/SettingsLayout';
import { adminSections } from '@/config/adminSections';
import { FormBuilder } from '@/components/forms/FormBuilder';

export default function AdminFormBuilder() {
  return (
    <SettingsLayout sections={adminSections} fullHeight>
      <FormBuilder />
    </SettingsLayout>
  );
}
