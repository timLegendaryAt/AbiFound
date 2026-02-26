import { useMemo } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
// SettingsRelationships import kept for redirect only
import { SettingsSidebar } from '@/components/SettingsSidebar';
import { settingsSections } from '@/config/settingsSections';
import { AppLayout } from '@/components/AppLayout';
import { useFeatureAccess } from '@/hooks/useFeatureAccess';
import { useAuth } from '@/contexts/AuthContext';

import SettingsProfile from '@/pages/settings/SettingsProfile';

import SettingsSharing from '@/pages/settings/SettingsSharing';
import SettingsCompany from '@/pages/settings/SettingsCompany';
import SettingsTeam from '@/pages/settings/SettingsTeam';
import SettingsDiligence from '@/pages/settings/SettingsDiligence';
import SettingsDocuments from '@/pages/settings/SettingsDocuments';
import SettingsCalendar from '@/pages/settings/SettingsCalendar';
import SettingsMessages from '@/pages/settings/SettingsMessages';

const COMPANY_SETTINGS_PATHS = ['/settings/company', '/settings/team', '/settings/diligence', '/settings/documents', '/settings/calendar'];

export function SettingsPage() {
  const { hasAccess } = useFeatureAccess();
  const { isAdmin, isImpersonating } = useAuth();
  const showCompanySettings = isAdmin || isImpersonating;

  const filteredSections = useMemo(() => {
    if (showCompanySettings) return settingsSections;
    return settingsSections
      .map(section => ({
        ...section,
        items: section.items.filter(item => !COMPANY_SETTINGS_PATHS.includes(item.path)),
      }))
      .filter(section => section.items.length > 0);
  }, [showCompanySettings]);

  return (
    <AppLayout>
      <div className="h-[calc(100vh-128px)] flex bg-background rounded-3xl border overflow-hidden">
        <SettingsSidebar sections={filteredSections} />
        <main className="flex-1 overflow-auto p-6">
          <Routes>
            <Route path="profile" element={<SettingsProfile />} />
            <Route path="relationships" element={<Navigate to="/relationships" replace />} />
            <Route path="sharing" element={<SettingsSharing />} />
            <Route path="messages" element={<SettingsMessages />} />
            {showCompanySettings && (
              <>
                <Route path="company" element={<SettingsCompany />} />
                <Route path="team" element={<SettingsTeam />} />
                <Route path="diligence" element={<SettingsDiligence />} />
                <Route path="documents" element={<SettingsDocuments />} />
                <Route path="calendar" element={<SettingsCalendar />} />
              </>
            )}
            <Route path="*" element={<Navigate to="profile" replace />} />
          </Routes>
        </main>
      </div>
    </AppLayout>
  );
}
