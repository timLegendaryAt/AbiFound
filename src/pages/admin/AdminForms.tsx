import { SettingsLayout } from '@/components/SettingsLayout';
import { adminSections } from '@/config/adminSections';
import { FormsList } from '@/components/forms/FormsList';

export default function AdminForms() {
  return (
    <SettingsLayout sections={adminSections}>
      <FormsList />
    </SettingsLayout>
  );
}
