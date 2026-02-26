import { ShareLinksList } from '@/components/sharing/ShareLinksList';

export default function SettingsSharing() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Sharing</h1>
        <p className="text-muted-foreground">
          Manage public links to share your pages with non-users.
        </p>
      </div>
      <ShareLinksList />
    </div>
  );
}
