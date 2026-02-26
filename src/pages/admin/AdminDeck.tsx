import { SettingsLayout } from '@/components/SettingsLayout';
import { adminSections } from '@/config/adminSections';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

export default function AdminDeck() {
  return (
    <SettingsLayout sections={adminSections}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Deck Settings</h1>
          <p className="text-muted-foreground">
            Configure deck sharing and visibility options.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Deck Visibility</CardTitle>
            <CardDescription>
              Control how your deck is shared with investors.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="deck-public" className="flex flex-col gap-1">
                <span>Public Access</span>
                <span className="font-normal text-sm text-muted-foreground">
                  Allow anyone with the link to view your deck
                </span>
              </Label>
              <Switch id="deck-public" />
            </div>
            
            <div className="flex items-center justify-between">
              <Label htmlFor="deck-download" className="flex flex-col gap-1">
                <span>Allow Downloads</span>
                <span className="font-normal text-sm text-muted-foreground">
                  Let viewers download a copy of your deck
                </span>
              </Label>
              <Switch id="deck-download" />
            </div>
          </CardContent>
        </Card>
      </div>
    </SettingsLayout>
  );
}
