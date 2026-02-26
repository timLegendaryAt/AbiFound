import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Presentation } from 'lucide-react';

export default function Deck() {
  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <Presentation className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold">Deck</h1>
        </div>
        
        <Card>
          <CardHeader>
            <CardTitle>Your Pitch Deck</CardTitle>
            <CardDescription>
              Upload and manage your pitch deck to share with investors.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Deck management features coming soon.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
