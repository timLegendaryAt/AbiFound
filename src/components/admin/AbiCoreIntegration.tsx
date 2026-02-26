import { useAbiCoreSync } from '@/hooks/useAbiCoreSync';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, Wifi, WifiOff, ArrowDownLeft, ArrowUpRight, Bug } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

export function AbiCoreIntegration() {
  const {
    syncLogs,
    logsLoading,
    refetchLogs,
    testConnection,
    isTestingConnection,
    lastTestResult,
    debugConnection,
    isDebuggingConnection,
    lastDebugResult,
    lastSuccessfulConnection,
  } = useAbiCoreSync();

  const isConnected = lastTestResult?.success && lastTestResult?.connected;
  const connectionError = lastTestResult?.success === false ? lastTestResult?.error : null;

  return (
    <div className="space-y-6">
      {/* Connection Status Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {isConnected ? (
              <Wifi className="h-5 w-5 text-green-500" />
            ) : lastTestResult?.success === false ? (
              <WifiOff className="h-5 w-5 text-destructive" />
            ) : (
              <Wifi className="h-5 w-5 text-muted-foreground" />
            )}
            AbiCore Platform Connection
          </CardTitle>
          <CardDescription>
            Bi-directional API connection with the AbiCore platform
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Status:</span>
                {isConnected ? (
                  <Badge variant="default" className="bg-green-500">Connected</Badge>
                ) : lastTestResult?.success === false ? (
                  <Badge variant="destructive">Disconnected</Badge>
                ) : (
                  <Badge variant="secondary">Unknown</Badge>
                )}
              </div>
              {lastSuccessfulConnection && (
                <p className="text-xs text-muted-foreground">
                  Last successful connection: {format(new Date(lastSuccessfulConnection.created_at), 'PPp')}
                </p>
              )}
              {connectionError && (
                <p className="text-xs text-destructive">{connectionError}</p>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => debugConnection()}
                disabled={isDebuggingConnection}
              >
                {isDebuggingConnection ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Debugging...
                  </>
                ) : (
                  <>
                    <Bug className="mr-2 h-4 w-4" />
                    Debug
                  </>
                )}
              </Button>
              <Button
                onClick={() => testConnection()}
                disabled={isTestingConnection}
              >
                {isTestingConnection ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Testing...
                  </>
                ) : (
                  'Test Connection'
                )}
              </Button>
            </div>
          </div>

          {/* Debug Information Panel */}
          {lastDebugResult && (
            <div className="mt-4 p-4 bg-muted rounded-lg text-xs font-mono space-y-2">
              <div className="font-semibold text-sm mb-2">Debug Information:</div>
              <div><span className="text-muted-foreground">Target URL:</span> {lastDebugResult.debug.target_url}</div>
              <div><span className="text-muted-foreground">Secret Configured:</span> {lastDebugResult.debug.secret_configured ? 'Yes' : 'No'}</div>
              <div><span className="text-muted-foreground">Secret Preview:</span> {lastDebugResult.debug.secret_preview}</div>
              <div><span className="text-muted-foreground">Secret Length:</span> {lastDebugResult.debug.secret_length}</div>
              
              {lastDebugResult.debug.health_check && (
                <div className="mt-2 pt-2 border-t border-border">
                  <div className="font-semibold mb-1">Health Check:</div>
                  <div><span className="text-muted-foreground">HTTP Status:</span> {lastDebugResult.debug.health_check.status}</div>
                  <div><span className="text-muted-foreground">OK:</span> {lastDebugResult.debug.health_check.ok ? 'Yes' : 'No'}</div>
                  <div><span className="text-muted-foreground">Response Time:</span> {lastDebugResult.debug.health_check.response_time_ms}ms</div>
                  <div className="mt-1">
                    <span className="text-muted-foreground">Response:</span>
                    <pre className="mt-1 p-2 bg-background rounded overflow-x-auto">
                      {JSON.stringify(lastDebugResult.debug.health_check.response, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {lastDebugResult.debug.secret_verification && (
                <div className="mt-2 pt-2 border-t border-border">
                  <div className="font-semibold mb-1">Secret Verification:</div>
                  <div><span className="text-muted-foreground">Status:</span> {lastDebugResult.debug.secret_verification.status}</div>
                  <div className="mt-1">
                    <span className="text-muted-foreground">Response:</span>
                    <pre className="mt-1 p-2 bg-background rounded overflow-x-auto">
                      {JSON.stringify(lastDebugResult.debug.secret_verification.response, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {lastDebugResult.debug.capabilities && (
                <div className="mt-2 pt-2 border-t border-border">
                  <div className="font-semibold mb-1">Capabilities (get_status):</div>
                  <div><span className="text-muted-foreground">Status:</span> {lastDebugResult.debug.capabilities.status}</div>
                  <div className="mt-1">
                    <span className="text-muted-foreground">Response:</span>
                    <pre className="mt-1 p-2 bg-background rounded overflow-x-auto">
                      {JSON.stringify(lastDebugResult.debug.capabilities.response, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {lastDebugResult.debug.fetch_error && (
                <div className="mt-2 pt-2 border-t border-border text-destructive">
                  <div className="font-semibold">Fetch Error:</div>
                  <div>{lastDebugResult.debug.fetch_error}</div>
                </div>
              )}
            </div>
          )}

          {/* Show debug info from test result if available */}
          {lastTestResult?.debug && !lastDebugResult && (
            <div className="mt-4 p-4 bg-muted rounded-lg text-xs font-mono space-y-1">
              <div className="font-semibold text-sm mb-2">Connection Details:</div>
              <div><span className="text-muted-foreground">Target:</span> {lastTestResult.debug.target_url as string}</div>
              <div><span className="text-muted-foreground">Secret Used:</span> {lastTestResult.debug.secret_used as string}</div>
              <div><span className="text-muted-foreground">Response Time:</span> {lastTestResult.debug.response_time_ms as number}ms</div>
              <div><span className="text-muted-foreground">HTTP Status:</span> {lastTestResult.debug.http_status as number}</div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sync Log Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>AbiCore Sync Log</CardTitle>
              <CardDescription>Recent AbiCore synchronization events</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetchLogs()}
              disabled={logsLoading}
            >
              <RefreshCw className={cn('h-4 w-4', logsLoading && 'animate-spin')} />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {logsLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : syncLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No AbiCore sync events yet. Test the connection to see logs.
            </div>
          ) : (
            <div className="space-y-2">
              {syncLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 text-sm"
                >
                  {log.direction === 'inbound' ? (
                    <ArrowDownLeft className="h-4 w-4 text-blue-500 shrink-0" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4 text-purple-500 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{log.action}</span>
                      <Badge
                        variant={log.status === 'success' ? 'default' : log.status === 'info' ? 'secondary' : 'destructive'}
                        className={log.status === 'success' ? 'bg-green-500' : ''}
                      >
                        {log.status}
                      </Badge>
                    </div>
                    {log.error_message && (
                      <p className="text-xs text-destructive truncate">{log.error_message}</p>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {format(new Date(log.created_at), 'MMM d, HH:mm:ss')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
