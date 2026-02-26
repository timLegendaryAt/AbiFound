import { useState } from 'react';
import { AppLayout } from '@/components/AppLayout';
import { SettingsSidebar } from '@/components/SettingsSidebar';
import { adminSections } from '@/config/adminSections';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { RefreshCw, AlertTriangle, Link2Off, ServerCrash, UserX, RotateCcw, X } from 'lucide-react';
import { useAdminErrors } from '@/hooks/useAdminErrors';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';

type TabType = 'sync' | 'platform' | 'config';

export default function AdminErrors() {
  const [activeTab, setActiveTab] = useState<TabType>('sync');
  const navigate = useNavigate();
  const {
    syncErrors,
    platformErrors,
    configIssues,
    syncErrorsLoading,
    platformErrorsLoading,
    configIssuesLoading,
    retrySync,
    isRetrying,
    clearSyncError,
    isClearingError,
    refetchAll,
  } = useAdminErrors();

  const tabs = [
    { id: 'sync' as const, label: 'Sync Errors', count: syncErrors.length, icon: Link2Off },
    { id: 'platform' as const, label: 'Platform Errors', count: platformErrors.length, icon: ServerCrash },
    { id: 'config' as const, label: 'Config Issues', count: configIssues.length, icon: UserX },
  ];

  return (
    <AppLayout>
      <div className="h-[calc(100vh-128px)] flex bg-background rounded-3xl border overflow-hidden">
        <SettingsSidebar sections={adminSections} />
        <main className="flex-1 p-6 overflow-auto">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">System Errors</h1>
            <p className="text-muted-foreground">Monitor and resolve system issues</p>
          </div>
          <Button variant="outline" size="sm" onClick={refetchAll} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-2 border-b">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors',
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
              {tab.count > 0 && (
                <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-xs">
                  {tab.count}
                </Badge>
              )}
            </button>
          ))}
        </div>

        {/* Sync Errors Tab */}
        {activeTab === 'sync' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link2Off className="h-5 w-5 text-destructive" />
                Update Sync Errors
              </CardTitle>
              <CardDescription>
                Updates that failed to sync to AbiVC or are pending synchronization
              </CardDescription>
            </CardHeader>
            <CardContent>
              {syncErrorsLoading ? (
                <p className="text-muted-foreground text-sm">Loading...</p>
              ) : syncErrors.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <AlertTriangle className="h-12 w-12 mx-auto mb-2 opacity-20" />
                  <p>No sync errors</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Update</TableHead>
                      <TableHead>Author</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Error</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {syncErrors.map((error) => (
                      <TableRow key={error.id}>
                        <TableCell className="font-medium max-w-[200px] truncate">
                          {error.title}
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            <div>{error.author?.full_name || 'Unknown'}</div>
                            <div className="text-muted-foreground text-xs">
                              {error.author?.email}
                            </div>
                            {!error.author?.company_id && (
                              <Badge variant="outline" className="mt-1 text-xs bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
                                No company
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={error.sync_error ? 'destructive' : 'outline'}>
                            {error.sync_error ? 'Failed' : 'Pending'}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-[250px]">
                          <span className="text-xs text-destructive truncate block">
                            {error.sync_error || 'Not synced yet'}
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {format(new Date(error.created_at), 'MMM d, h:mm a')}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => retrySync(error.id)}
                              disabled={isRetrying || !error.author?.company_id}
                              title={!error.author?.company_id ? 'Link company first' : 'Retry sync'}
                            >
                              <RotateCcw className="h-4 w-4" />
                            </Button>
                            {error.sync_error && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => clearSyncError(error.id)}
                                disabled={isClearingError}
                                title="Dismiss error"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}

        {/* Platform Errors Tab */}
        {activeTab === 'platform' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ServerCrash className="h-5 w-5 text-destructive" />
                Platform API Errors
              </CardTitle>
              <CardDescription>
                Failed API calls to external platforms (AbiVC, AbiCore)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {platformErrorsLoading ? (
                <p className="text-muted-foreground text-sm">Loading...</p>
              ) : platformErrors.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <AlertTriangle className="h-12 w-12 mx-auto mb-2 opacity-20" />
                  <p>No platform errors</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Action</TableHead>
                      <TableHead>Direction</TableHead>
                      <TableHead>Error</TableHead>
                      <TableHead>Timestamp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {platformErrors.map((error) => (
                      <TableRow key={error.id}>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs">
                            {error.action}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={error.direction === 'inbound' ? 'secondary' : 'default'}>
                            {error.direction}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-[400px]">
                          <span className="text-xs text-destructive">
                            {error.error_message || 'Unknown error'}
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {format(new Date(error.created_at), 'MMM d, h:mm a')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}

        {/* Config Issues Tab */}
        {activeTab === 'config' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserX className="h-5 w-5 text-yellow-600" />
                Configuration Issues
              </CardTitle>
              <CardDescription>
                Users or settings that need attention to function properly
              </CardDescription>
            </CardHeader>
            <CardContent>
              {configIssuesLoading ? (
                <p className="text-muted-foreground text-sm">Loading...</p>
              ) : configIssues.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <AlertTriangle className="h-12 w-12 mx-auto mb-2 opacity-20" />
                  <p>No configuration issues</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Issue</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {configIssues.map((issue) => (
                      <TableRow key={issue.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{issue.full_name || 'No name'}</div>
                            <div className="text-muted-foreground text-sm">{issue.email}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
                            No company linked
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {format(new Date(issue.created_at), 'MMM d, yyyy')}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/admin/users/${issue.user_id}`)}
                          >
                            Fix
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}
      </div>
        </main>
      </div>
    </AppLayout>
  );
}
