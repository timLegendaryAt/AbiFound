import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { SettingsLayout } from '@/components/SettingsLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, RefreshCw, Save, User, Database, ChevronDown, ChevronUp, UserCheck, Camera, Inbox, KeyRound, Upload, Loader2, RotateCcw } from 'lucide-react';
import { CompanyDocumentsTab } from '@/components/admin/CompanyDocumentsTab';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { adminSections } from '@/config/adminSections';
import { useUserExternalData, useCompanyExternalData, groupExternalDataBySource } from '@/hooks/useUserExternalData';
import { useAuth } from '@/contexts/AuthContext';
import { SSOTDataSection } from '@/components/admin/SSOTDataSection';
import { useCompanyFormSubmissions } from '@/hooks/useFormSubmissions';
import { useForm as useSingleForm, FormElement } from '@/hooks/useForms';
import { useTierDefinitions } from '@/hooks/useTierDefinitions';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format } from 'date-fns';


type TabType = 'profile' | 'data' | 'ingest' | 'documents';

interface UserProfile {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  tag: string | null;
  company_id: string | null;
  company_name: string | null;
  company_industry: string | null;
  website: string | null;
  avatar_url: string | null;
  source: string | null;
  last_login: string | null;
  created_at: string;
  updated_at: string;
  role: 'admin' | 'user';
}
export default function AdminUserDetail() {
  const [activeTab, setActiveTab] = useState<TabType>('profile');
  const {
    userId
  } = useParams<{
    userId: string;
  }>();
  const navigate = useNavigate();
  const {
    toast
  } = useToast();
  const {
    impersonateUser
  } = useAuth();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    tag: '',
    company_name: '',
    company_industry: '',
    website: '',
    role: 'user' as 'admin' | 'user',
    avatar_url: '',
    tier: 'free' as string,
  });
  const { tiers: tierDefinitions } = useTierDefinitions();
  const activeTiers = tierDefinitions.filter(t => t.is_active);
  const [tagError, setTagError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [isResettingOnboarding, setIsResettingOnboarding] = useState(false);
  const [isResyncing, setIsResyncing] = useState(false);
  const [resyncResult, setResyncResult] = useState<{
    founder_fields: number;
    abivc_fields: number;
    total_fields: number;
    abicore_forwarded: boolean;
    abicore_error: string | null;
  } | null>(null);
  const {
    data: externalData,
    isLoading: isLoadingExternalData,
    refetch: refetchExternalData
  } = useUserExternalData(user?.user_id);
  const groupedData = groupExternalDataBySource(externalData);
  const fetchUser = async () => {
    if (!userId) return;
    setIsLoading(true);
    try {
      // Fetch profile
      const {
        data: profile,
        error: profileError
      } = await supabase.from('profiles').select('*').eq('id', userId).single();
      if (profileError) throw profileError;

      // Fetch role
      const {
        data: roleData,
        error: roleError
      } = await supabase.from('user_roles').select('role').eq('user_id', profile.user_id).single();
      if (roleError && roleError.code !== 'PGRST116') throw roleError;
      const userWithRole: UserProfile = {
        ...profile,
        role: (roleData?.role || 'user') as 'admin' | 'user'
      };
      setUser(userWithRole);

      // Fetch company tier
      let companyTier = 'free';
      if (profile.company_id) {
        const { data: companyData } = await supabase
          .from('companies')
          .select('tier')
          .eq('id', profile.company_id)
          .single();
        if (companyData?.tier) companyTier = companyData.tier;
      }

      setFormData({
        full_name: profile.full_name || '',
        tag: profile.tag || '',
        company_name: profile.company_name || '',
        company_industry: profile.company_industry || '',
        website: profile.website || '',
        role: userWithRole.role,
        avatar_url: profile.avatar_url || '',
        tier: companyTier,
      });
      setTagError(null);
    } catch (error) {
      console.error('Error fetching user:', error);
      toast({
        title: 'Error',
        description: 'Failed to load user details',
        variant: 'destructive'
      });
      navigate('/admin/companies');
    } finally {
      setIsLoading(false);
    }
  };
  useEffect(() => {
    fetchUser();
  }, [userId]);
  const validateTag = (tag: string): string | null => {
    if (!tag) return null; // Empty is valid (optional)
    if (tag.length < 3 || tag.length > 30) {
      return 'Tag must be 3-30 characters';
    }
    if (!/^[a-zA-Z0-9-]+$/.test(tag)) {
      return 'Tag can only contain letters, numbers, and hyphens';
    }
    return null;
  };

  const handleSave = async () => {
    if (!user) return;
    
    // Validate tag format
    const tagValidationError = validateTag(formData.tag);
    if (tagValidationError) {
      setTagError(tagValidationError);
      return;
    }
    setTagError(null);
    
    setIsSaving(true);
    try {
      // Update profile
      const tagValue = formData.tag.trim() || null;
      const {
        error: profileError
      } = await supabase.from('profiles').update({
        full_name: formData.full_name || null,
        tag: tagValue,
        company_name: formData.company_name || null,
        company_industry: formData.company_industry || null,
        website: formData.website || null,
        avatar_url: formData.avatar_url || null
      }).eq('id', user.id);
      
      if (profileError) {
        // Check for unique constraint violation
        if (profileError.code === '23505' && profileError.message?.includes('tag')) {
          setTagError('This tag is already taken');
          setIsSaving(false);
          return;
        }
        throw profileError;
      }

      // Update role
      const {
        error: roleError
      } = await supabase.from('user_roles').update({
        role: formData.role
      }).eq('user_id', user.user_id);
      if (roleError) throw roleError;

      // Update company tier if user has a company
      if (user.company_id) {
        const { error: tierError } = await supabase
          .from('companies')
          .update({ tier: formData.tier as any })
          .eq('id', user.company_id);
        if (tierError) throw tierError;
      }

      toast({
        title: 'Success',
        description: 'User updated successfully'
      });

      // Refresh user data
      fetchUser();
    } catch (error) {
      console.error('Error updating user:', error);
      toast({
        title: 'Error',
        description: 'Failed to update user',
        variant: 'destructive'
      });
    } finally {
      setIsSaving(false);
    }
  };
  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleString();
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `${user.user_id}/${crypto.randomUUID()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      setFormData((prev) => ({ ...prev, avatar_url: publicUrl }));

      toast({
        title: 'Success',
        description: 'Avatar uploaded. Click Save to apply changes.',
      });
    } catch (error) {
      console.error('Error uploading avatar:', error);
      toast({
        title: 'Error',
        description: 'Failed to upload avatar',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const toggleExpand = (id: string) => {
    setExpandedItems(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };
  const formatFieldValue = (value: unknown): string => {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      // Handle AbiVC format: { value: "..." }
      if ('value' in obj && typeof obj.value === 'string') {
        return obj.value;
      }
      // Handle AbiCore format: { output: "...", ... }
      if ('output' in obj && typeof obj.output === 'string') {
        return obj.output;
      }
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  };
  const getWorkflowMetadata = (value: unknown): {
    workflow_name?: string;
    field_name?: string;
  } | null => {
    if (value === null || value === undefined || typeof value !== 'object') return null;
    const obj = value as Record<string, unknown>;
    if ('workflow_name' in obj || 'field_name' in obj) {
      return {
        workflow_name: obj.workflow_name as string | undefined,
        field_name: obj.field_name as string | undefined
      };
    }
    return null;
  };
  const getSourceDisplayName = (source: string): string => {
    const names: Record<string, string> = {
      abivc: 'AbiVC',
      abivc_intake: 'AbiVC Intake',
      abicore: 'AbiCore'
    };
    return names[source] || source;
  };
  const getSourceColor = (source: string): string => {
    const colors: Record<string, string> = {
      abivc: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
      abivc_intake: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
      abicore: 'bg-green-500/10 text-green-500 border-green-500/20'
    };
    return colors[source] || 'bg-muted text-muted-foreground';
  };
  if (isLoading) {
    return <SettingsLayout sections={adminSections}>
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">Loading...</div>
        </div>
      </SettingsLayout>;
  }
  if (!user) {
    return <SettingsLayout sections={adminSections}>
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">User not found</div>
        </div>
      </SettingsLayout>;
  }
  const handleImpersonate = async () => {
    if (!user) return;
    if (!confirm(`Are you sure you want to login as ${user.email}?\n\nYou will be signed in as this user and can see everything they see.`)) return;
    try {
      await impersonateUser(user.user_id, 'Admin support session');
    } catch (error) {
      console.error('Error impersonating user:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to impersonate user',
        variant: 'destructive'
      });
    }
  };

  const handlePasswordReset = async () => {
    if (!user) return;
    if (!confirm(`Send a password reset email to ${user.email}?`)) return;
    setIsSendingReset(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-auth-email', {
        body: {
          action: 'password-reset',
          email: user.email,
          redirect_to: window.location.origin,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: 'Email sent', description: `Password reset email sent to ${user.email}` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message || 'Failed to send reset email' });
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleResetOnboarding = async () => {
    if (!user) return;
    if (!confirm(`Reset onboarding for ${user.email}?\n\nThis will require the user to complete onboarding again on their next login.`)) return;
    setIsResettingOnboarding(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ onboarding_completed: false })
        .eq('user_id', user.user_id);
      if (error) throw error;
      toast({ title: 'Onboarding reset', description: `Onboarding has been reset for ${user.email}` });
      fetchUser();
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message || 'Failed to reset onboarding' });
    } finally {
      setIsResettingOnboarding(false);
    }
  };

  const handleResyncIngest = async () => {
    if (!user?.company_id) {
      toast({ variant: 'destructive', title: 'Error', description: 'No company linked to this user' });
      return;
    }
    setIsResyncing(true);
    setResyncResult(null);
    try {
      const { data, error } = await supabase.functions.invoke('admin-resync-ingest', {
        body: { company_id: user.company_id },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Resync failed');
      setResyncResult({
        founder_fields: data.founder_fields,
        abivc_fields: data.abivc_fields,
        total_fields: data.total_fields,
        abicore_forwarded: data.abicore_forwarded,
        abicore_error: data.abicore_error,
      });
      toast({
        title: 'Resync complete',
        description: `${data.total_fields} fields sent. AbiCore: ${data.abicore_forwarded ? 'accepted' : 'failed'}`,
      });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Resync failed', description: error.message || 'Unknown error' });
    } finally {
      setIsResyncing(false);
    }
  };

  const tabClass = (tab: TabType) =>
    cn(
      'text-sm transition-colors cursor-pointer hover:text-foreground',
      activeTab === tab
        ? 'text-foreground font-semibold'
        : 'text-muted-foreground font-normal'
    );

  return <SettingsLayout sections={adminSections}>
      <div className="space-y-6">
        {/* Header with inline tabs */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/admin/companies')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-baseline gap-6 flex-1">
            <h1 className="text-3xl font-bold">{user.full_name || 'Unnamed User'}</h1>
            <nav className="flex items-center gap-2 text-sm">
              <button
                className={tabClass('profile')}
                onClick={() => setActiveTab('profile')}
              >
                Profile
              </button>
              <span className="text-muted-foreground">/</span>
               <button
                className={tabClass('data')}
                onClick={() => setActiveTab('data')}
              >
                Data
              </button>
              <span className="text-muted-foreground">/</span>
              <button
                className={tabClass('ingest')}
                onClick={() => setActiveTab('ingest')}
              >
                Ingest
              </button>
              <span className="text-muted-foreground">/</span>
              <button
                className={tabClass('documents')}
                onClick={() => setActiveTab('documents')}
              >
                Documents
              </button>
            </nav>
          </div>
          <Button variant="outline" onClick={handleResetOnboarding} disabled={isResettingOnboarding} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            {isResettingOnboarding ? 'Resetting...' : 'Reset Onboarding'}
          </Button>
          <Button variant="outline" onClick={handlePasswordReset} disabled={isSendingReset} className="gap-2">
            <KeyRound className="h-4 w-4" />
            {isSendingReset ? 'Sending...' : 'Reset Password'}
          </Button>
          <Button variant="outline" onClick={handleImpersonate} className="gap-2">
            <UserCheck className="h-4 w-4" />
            Login as User
          </Button>
        </div>

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Profile Information</CardTitle>
                <CardDescription>
                  Basic user information and account details
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Avatar Upload Section */}
                <div className="flex items-center gap-4 pb-4 border-b">
                  <Avatar className="h-16 w-16">
                    <AvatarImage src={formData.avatar_url} alt={user.full_name || 'User avatar'} />
                    <AvatarFallback className="text-lg">
                      {user.full_name?.charAt(0)?.toUpperCase() || user.email.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <input
                      type="file"
                      id="avatar-upload"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById('avatar-upload')?.click()}
                      disabled={isUploading}
                      className="gap-2"
                    >
                      <Camera className="h-4 w-4" />
                      {isUploading ? 'Uploading...' : 'Upload Avatar'}
                    </Button>
                    <p className="text-xs text-muted-foreground mt-1">
                      JPG, PNG or GIF. Max 5MB.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="full_name">Full Name</Label>
                    <Input id="full_name" value={formData.full_name} onChange={e => setFormData(prev => ({
                    ...prev,
                    full_name: e.target.value
                  }))} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" value={user.email} disabled className="bg-muted" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tag">Tag</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">//</span>
                    <Input 
                      id="tag" 
                      value={formData.tag} 
                      onChange={e => {
                        setTagError(null);
                        setFormData(prev => ({
                          ...prev,
                          tag: e.target.value.replace(/[^a-zA-Z0-9-]/g, '')
                        }));
                      }}
                      placeholder="johndoe"
                      className={tagError ? 'border-destructive' : ''}
                    />
                  </div>
                  {tagError && (
                    <p className="text-sm text-destructive">{tagError}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Unique identifier for mentions (3-30 characters, letters, numbers, and hyphens only)
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  <Select value={formData.role} onValueChange={(value: 'admin' | 'user') => setFormData(prev => ({
                  ...prev,
                  role: value
                }))}>
                    <SelectTrigger className="w-full max-w-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="admin">Super Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tier">Subscription Tier</Label>
                  <Select value={formData.tier} onValueChange={(value: string) => setFormData(prev => ({
                    ...prev,
                    tier: value
                  }))}>
                    <SelectTrigger className="w-full max-w-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {activeTiers.length > 0 ? activeTiers.map(t => (
                        <SelectItem key={t.tier_key} value={t.tier_key}>{t.display_name}</SelectItem>
                      )) : (
                        <>
                          <SelectItem value="free">Free</SelectItem>
                          <SelectItem value="tier1">Tier 1</SelectItem>
                        </>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Company Information</CardTitle>
                <CardDescription>
                  Business and company details synced from external platforms
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="company_name">Company Name</Label>
                    <Input id="company_name" value={formData.company_name} onChange={e => setFormData(prev => ({
                    ...prev,
                    company_name: e.target.value
                  }))} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="company_industry">Industry</Label>
                    <Input id="company_industry" value={formData.company_industry} onChange={e => setFormData(prev => ({
                    ...prev,
                    company_industry: e.target.value
                  }))} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="website">Website</Label>
                  <Input id="website" value={formData.website} onChange={e => setFormData(prev => ({
                  ...prev,
                  website: e.target.value
                }))} placeholder="https://example.com" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Sync Information</CardTitle>
                <CardDescription>
                  Details about external platform synchronization
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Source:</span>
                    <span className="ml-2 font-medium">{user.source || 'Manual'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">User ID:</span>
                    <span className="ml-2 font-mono text-xs">{user.user_id || '-'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Last Login:</span>
                    <span className="ml-2">{formatDate(user.last_login)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Created:</span>
                    <span className="ml-2">{formatDate(user.created_at)}</span>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Resync Ingest to AbiCore</p>
                      <p className="text-xs text-muted-foreground">Re-send founder & intake data for analysis</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleResyncIngest}
                      disabled={isResyncing || !user.company_id}
                      className="gap-2"
                    >
                      {isResyncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      {isResyncing ? 'Syncing...' : 'Resync Ingest'}
                    </Button>
                  </div>
                  {resyncResult && (
                    <div className="rounded-md bg-muted p-3 text-xs space-y-1">
                      <div className="flex gap-4">
                        <span>Founder fields: <strong>{resyncResult.founder_fields}</strong></span>
                        <span>AbiVC fields: <strong>{resyncResult.abivc_fields}</strong></span>
                        <span>Total: <strong>{resyncResult.total_fields}</strong></span>
                      </div>
                      <div>
                        AbiCore:{' '}
                        {resyncResult.abicore_forwarded ? (
                          <Badge variant="outline" className="text-xs bg-green-500/10 text-green-600 border-green-500/20">Accepted</Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs bg-destructive/10 text-destructive border-destructive/20">
                            Failed{resyncResult.abicore_error ? `: ${resyncResult.abicore_error}` : ''}
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button onClick={handleSave} disabled={isSaving} className="gap-2">
                <Save className="h-4 w-4" />
                {isSaving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        )}

        {/* Data Tab */}
        {activeTab === 'data' && (
          <div className="space-y-8">
            {/* SSOT Data Section */}
            <SSOTDataSection companyId={user.company_id ?? undefined} />

            {/* Legacy External Data Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Legacy External Data</h2>
                  <p className="text-sm text-muted-foreground">
                    Data synced from AbiVC and older AbiCore workflows
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => refetchExternalData()} disabled={isLoadingExternalData} className="gap-2">
                  <RefreshCw className={`h-4 w-4 ${isLoadingExternalData ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </div>

              {isLoadingExternalData ? <Card>
                  <CardContent className="py-8">
                    <div className="text-center text-muted-foreground">
                      Loading external data...
                    </div>
                  </CardContent>
                </Card> : externalData.length === 0 ? <Card>
                  <CardContent className="py-8">
                    <div className="text-center text-muted-foreground">
                      No legacy external data has been synced for this user yet.
                    </div>
                  </CardContent>
                </Card> : Object.entries(groupedData).map(([source, stages]) => <Card key={source}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg flex items-center gap-2">
                          <Badge variant="outline" className={getSourceColor(source)}>
                            {getSourceDisplayName(source)}
                          </Badge>
                          Data
                        </CardTitle>
                        <span className="text-xs text-muted-foreground">
                          {Object.values(stages).flat().length} fields
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <Accordion type="multiple" className="w-full">
                        {Object.entries(stages).map(([stageName, items]) => <AccordionItem key={stageName} value={stageName}>
                            <AccordionTrigger className="text-sm font-medium">
                              {stageName}
                              <Badge variant="secondary" className="ml-2">
                                {items.length}
                              </Badge>
                            </AccordionTrigger>
                            <AccordionContent>
                              <div className="space-y-3 pt-2">
                                {items.map(item => {
                          const content = formatFieldValue(item.field_value);
                          const isLong = content.length > 300;
                          const isExpanded = expandedItems.has(item.id);
                          const metadata = getWorkflowMetadata(item.field_value);
                          return <div key={item.id} className="flex flex-col gap-1 p-3 rounded-lg bg-muted/50">
                                      <div className="flex items-start justify-between gap-2">
                                        <span className="text-sm font-medium text-foreground">
                                          {item.field_label || item.data_type}
                                        </span>
                                        {item.version && item.version > 1 && <Badge variant="outline" className="text-xs shrink-0">
                                            v{item.version}
                                          </Badge>}
                                      </div>
                                      
                                      {metadata && (metadata.workflow_name || metadata.field_name) && <div className="flex gap-2 flex-wrap">
                                          {metadata.workflow_name && <Badge variant="secondary" className="text-xs">
                                              {metadata.workflow_name}
                                            </Badge>}
                                          {metadata.field_name && <Badge variant="outline" className="text-xs">
                                              {metadata.field_name}
                                            </Badge>}
                                        </div>}
                                      
                                      <div className="text-sm text-muted-foreground whitespace-pre-wrap">
                                        {isLong && !isExpanded ? content.slice(0, 300) + '...' : content}
                                      </div>
                                      
                                      {isLong && <Button variant="ghost" size="sm" onClick={() => toggleExpand(item.id)} className="self-start h-7 px-2 text-xs gap-1">
                                          {isExpanded ? <>
                                              <ChevronUp className="h-3 w-3" />
                                              Show less
                                            </> : <>
                                              <ChevronDown className="h-3 w-3" />
                                              Show more
                                            </>}
                                        </Button>}
                                      
                                      <span className="text-xs text-muted-foreground/60 mt-1">
                                        Synced: {formatDate(item.synced_at)}
                                      </span>
                                    </div>;
                        })}
                              </div>
                            </AccordionContent>
                          </AccordionItem>)}
                      </Accordion>
                    </CardContent>
                  </Card>)}
            </div>
          </div>
        )}
        {/* Ingest Tab */}
        {activeTab === 'ingest' && (
          <CompanyIngestTab companyId={user.company_id ?? undefined} />
        )}
        {/* Documents Tab */}
        {activeTab === 'documents' && user.company_id && (
          <CompanyDocumentsTab companyId={user.company_id} />
        )}
      </div>
    </SettingsLayout>;
}

function CompanyIngestTab({ companyId }: { companyId: string | undefined }) {
  const { data: submissions, isLoading } = useCompanyFormSubmissions(companyId);
  const { data: externalData, isLoading: externalLoading } = useCompanyExternalData(companyId);
  const [poolItems, setPoolItems] = useState<any[]>([]);
  const [poolLoading, setPoolLoading] = useState(false);
  const [clearingPool, setClearingPool] = useState(false);
  const { toast } = useToast();

  const abivcData = externalData.filter((d) => d.source === 'abivc');

  const fetchPoolItems = async () => {
    if (!companyId) return;
    setPoolLoading(true);
    const { data } = await supabase
      .from('revision_pool_items' as any)
      .select('*')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false });
    setPoolItems((data as any[]) || []);
    setPoolLoading(false);
  };

  useEffect(() => {
    fetchPoolItems();
  }, [companyId]);

  const handleClearPool = async () => {
    if (!companyId || !confirm('Clear all pool items? They will not be included in the next re-run.')) return;
    setClearingPool(true);
    const ids = poolItems.map((p: any) => p.id);
    await supabase.from('revision_pool_items' as any).delete().in('id', ids);
    setPoolItems([]);
    setClearingPool(false);
    toast({ title: 'Pool cleared' });
  };

  if (!companyId) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Inbox className="h-10 w-10 mx-auto mb-3 opacity-50" />
          No company linked to this user.
        </CardContent>
      </Card>
    );
  }

  // Group AbiVC data by stage_name
  const abivcByStage = abivcData.reduce<Record<string, typeof abivcData>>((acc, item) => {
    const stage = item.stage_name || 'General';
    if (!acc[stage]) acc[stage] = [];
    acc[stage].push(item);
    return acc;
  }, {});

  const isAllLoading = isLoading && externalLoading;

  if (isAllLoading) {
    return <div className="text-muted-foreground">Loading submissions...</div>;
  }

  // Group submissions by form
  const byForm = (submissions || []).reduce<Record<string, typeof submissions & []>>((acc, sub) => {
    const key = sub.form_id;
    if (!acc[key]) acc[key] = [];
    acc[key].push(sub);
    return acc;
  }, {});

  const hasAbivc = abivcData.length > 0;
  const hasForms = submissions && submissions.length > 0;
  const hasPool = poolItems.length > 0;

  if (!hasAbivc && !hasForms && !hasPool) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Inbox className="h-10 w-10 mx-auto mb-3 opacity-50" />
          No ingest data for this company yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Revision Pool */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">Revision Pool</CardTitle>
              <CardDescription>
                {poolLoading ? 'Loading...' : `${poolItems.length} item${poolItems.length !== 1 ? 's' : ''} queued for next re-run`}
              </CardDescription>
            </div>
            {hasPool && (
              <Button variant="outline" size="sm" onClick={handleClearPool} disabled={clearingPool}>
                {clearingPool ? 'Clearing...' : 'Clear Pool'}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {!hasPool ? (
            <p className="text-sm text-muted-foreground">Pool is empty — no pending revision data.</p>
          ) : (
            <div className="space-y-2">
              {poolItems.map((item: any) => (
                <div key={item.id} className="flex flex-col gap-1 p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">{item.domain}/{item.l2_field_key}</Badge>
                    <Badge variant="secondary" className="text-xs">{item.source}</Badge>
                    <span className="text-xs text-muted-foreground ml-auto">
                      {format(new Date(item.created_at), 'MMM d, yyyy h:mm a')}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-3">{item.content}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* AbiVC Intake Data */}
      {hasAbivc && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">AbiVC Intake Data</CardTitle>
            <CardDescription>
              {abivcData.length} field{abivcData.length !== 1 ? 's' : ''} synced
              {abivcData[0]?.synced_at && ` · Last synced ${format(new Date(abivcData[0].synced_at), 'MMM d, yyyy h:mm a')}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(abivcByStage).map(([stage, items]) => (
                <div key={stage}>
                  <h4 className="text-sm font-medium text-muted-foreground mb-2">{stage}</h4>
                  <div className="space-y-2">
                    {items.map((item) => (
                      <div key={item.id} className="flex items-start gap-2 text-sm">
                        <span className="font-medium min-w-[140px] text-foreground">{item.field_label || item.data_type}</span>
                        <span className="text-muted-foreground">
                          {typeof item.field_value === 'string'
                            ? item.field_value
                            : item.field_value != null
                              ? JSON.stringify(item.field_value)
                              : '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Form Submissions */}
      {Object.entries(byForm).map(([formId, subs]) => (
        <FormSubmissionGroup key={formId} formId={formId} submissions={subs} />
      ))}
    </div>
  );
}

function FormSubmissionGroup({ formId, submissions }: { formId: string; submissions: Array<{ id: string; form_id: string; responses: Record<string, string | string[]>; respondent_email: string | null; respondent_name: string | null; submitted_at: string; forms: { name: string } | null }> }) {
  const { data: form } = useSingleForm(formId);
  const formName = submissions[0]?.forms?.name || 'Unknown Form';
  const elements: FormElement[] = form?.form_elements?.filter(
    (e) => e.type !== 'screen' && e.type !== 'exit_screen'
  ) || [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{formName}</CardTitle>
        <CardDescription>{submissions.length} submissions</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap">Submitted</TableHead>
                <TableHead className="whitespace-nowrap">Name</TableHead>
                <TableHead className="whitespace-nowrap">Email</TableHead>
                {elements.map((el) => (
                  <TableHead key={el.id} className="whitespace-nowrap">
                    {el.title}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {submissions.map((sub) => (
                <TableRow key={sub.id}>
                  <TableCell className="whitespace-nowrap text-sm">
                    {format(new Date(sub.submitted_at), 'MMM d, yyyy h:mm a')}
                  </TableCell>
                  <TableCell className="text-sm">{sub.respondent_name || '—'}</TableCell>
                  <TableCell className="text-sm">{sub.respondent_email || '—'}</TableCell>
                  {elements.map((el) => {
                    const val = sub.responses[el.id];
                    return (
                      <TableCell key={el.id} className="text-sm max-w-[200px] truncate">
                        {Array.isArray(val) ? val.join(', ') : val || '—'}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}