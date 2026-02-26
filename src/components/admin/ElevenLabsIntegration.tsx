import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Wifi, RefreshCw, CheckCircle, XCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export function ElevenLabsIntegration() {
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<'success' | 'error' | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const testConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    setTestError(null);

    try {
      const { data, error } = await supabase.functions.invoke('elevenlabs-scribe-token');

      if (error) throw new Error(error.message);
      if (!data?.token) throw new Error('No token returned');

      setTestResult('success');
      toast.success('ElevenLabs connection verified');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      setTestResult('error');
      setTestError(msg);
      toast.error('Connection test failed', { description: msg });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wifi className="h-5 w-5 text-green-500" />
            ElevenLabs
          </CardTitle>
          <CardDescription>
            ElevenLabs Scribe — realtime speech-to-text for the Abi input bar
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Status:</span>
                <Badge variant="default" className="bg-green-500">Connected</Badge>
              </div>
              {testResult === 'success' && (
                <p className="text-xs text-green-600 flex items-center gap-1">
                  <CheckCircle className="h-3 w-3" /> Connection verified
                </p>
              )}
              {testResult === 'error' && testError && (
                <p className="text-xs text-destructive flex items-center gap-1">
                  <XCircle className="h-3 w-3" /> {testError}
                </p>
              )}
            </div>
            <Button onClick={testConnection} disabled={isTesting}>
              {isTesting ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Testing...
                </>
              ) : (
                'Test Connection'
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
