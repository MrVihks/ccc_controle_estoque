import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getSettingsPageData } from '@/services/settings.service';
import { SettingsView } from '@/components/settings/settings-view';
import { PageLoadingSkeleton } from '@/components/shared/page-header';

export const metadata: Metadata = {
  title: 'Configurações',
};

async function SettingsContent() {
  const { profile, settings, email, units } = await getSettingsPageData();
  return (
    <SettingsView
      profile={profile}
      settings={settings}
      email={email}
      units={units}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}
