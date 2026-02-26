import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { SettingsLayout } from '@/components/SettingsLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Eye, Trash2, UserCheck, ChevronRight, ChevronDown, Globe } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { adminSections } from '@/config/adminSections';
import { useAuth } from '@/contexts/AuthContext';

interface CompanyUser {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  company_role: 'owner' | 'admin' | 'member' | null;
  app_role: 'admin' | 'user';
  last_login: string | null;
}

interface CompanyWithUsers {
  id: string;
  name: string;
  tier: 'free' | 'tier1';
  created_at: string;
  industry: string | null;
  website: string | null;
  tag: string | null;
  user_count: number;
  owner_user_id?: string;
  owner_profile_id?: string;
  users: CompanyUser[];
  contact_email?: string | null;
}

export default function AdminCompanies() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { impersonateUser } = useAuth();
  const [companies, setCompanies] = useState<CompanyWithUsers[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedCompanies, setExpandedCompanies] = useState<Set<string>>(new Set());

  const toggleCompany = (companyId: string) => {
    setExpandedCompanies(prev => {
      const next = new Set(prev);
      if (next.has(companyId)) {
        next.delete(companyId);
      } else {
        next.add(companyId);
      }
      return next;
    });
  };

  const fetchCompanies = async () => {
    try {
      const { data: companiesData, error: companiesError } = await supabase
        .from('companies')
        .select('id, name, tier, created_at, industry, website, tag')
        .order('created_at', { ascending: false });

      if (companiesError) throw companiesError;

      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, user_id, company_id, company_role, email, full_name, last_login');

      if (profilesError) throw profilesError;

      const { data: userRoles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role');

      if (rolesError) throw rolesError;

      // Fetch contact emails for partner companies from form submissions
      const partnerIds = (companiesData || []).filter(c => c.tag === 'partner').map(c => c.id);
      let submissionEmails: Record<string, string> = {};
      if (partnerIds.length > 0) {
        const { data: submissions } = await supabase
          .from('form_submissions')
          .select('company_id, respondent_email')
          .in('company_id', partnerIds);
        if (submissions) {
          for (const s of submissions) {
            if (s.company_id && s.respondent_email) {
              submissionEmails[s.company_id] = s.respondent_email;
            }
          }
        }
      }

      const roleMap = new Map<string, 'admin' | 'user'>();
      userRoles?.forEach(ur => {
        roleMap.set(ur.user_id, ur.role as 'admin' | 'user');
      });

      const companiesWithUsers: CompanyWithUsers[] = (companiesData || []).map((company) => {
        const companyProfiles = profiles?.filter((p) => p.company_id === company.id) || [];
        const owner = companyProfiles.find((p) => p.company_role === 'owner');
        
        const users: CompanyUser[] = companyProfiles.map(p => ({
          id: p.id,
          user_id: p.user_id,
          email: p.email,
          full_name: p.full_name,
          company_role: p.company_role as 'owner' | 'admin' | 'member' | null,
          app_role: roleMap.get(p.user_id) || 'user',
          last_login: p.last_login,
        }));

        return {
          id: company.id,
          name: company.name,
          tier: company.tier as 'free' | 'tier1',
          created_at: company.created_at,
          industry: company.industry,
          website: company.website,
          tag: company.tag,
          user_count: companyProfiles.length,
          owner_user_id: owner?.user_id,
          owner_profile_id: owner?.id,
          users,
          contact_email: submissionEmails[company.id] || null,
        };
      });

      setCompanies(companiesWithUsers);
    } catch (error) {
      console.error('Error fetching companies:', error);
      toast({
        title: 'Error',
        description: 'Failed to load companies',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, []);

  const handleViewCompany = (company: CompanyWithUsers) => {
    if (company.owner_profile_id) {
      navigate(`/admin/users/${company.owner_profile_id}`);
    } else {
      toast({
        title: 'No owner found',
        description: 'This company has no designated owner.',
        variant: 'destructive',
      });
    }
  };

  const handleImpersonate = async (company: CompanyWithUsers) => {
    if (!company.owner_user_id) {
      toast({
        title: 'Cannot impersonate',
        description: 'This company has no designated owner.',
        variant: 'destructive',
      });
      return;
    }

    if (!confirm(`Are you sure you want to login as the owner of ${company.name}?\n\nYou will be signed in as this user and can see everything they see.`)) return;

    try {
      await impersonateUser(company.owner_user_id, 'Admin support session');
    } catch (error) {
      console.error('Error impersonating user:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to impersonate user',
        variant: 'destructive',
      });
    }
  };

  const cleanupCompanyData = async (companyId: string) => {
    const del = async (table: string) => {
      const { error } = await (supabase as any).from(table).delete().eq('company_id', companyId);
      if (error) console.error(`Failed to delete ${table}:`, error);
    };

    // 1. Direct company_id tables
    await del('user_external_data');
    await del('ssot_company_data');
    await del('ssot_context_facts');
    await del('company_documents');
    await del('company_settings');
    await del('share_links');
    await del('calendar_events');
    await del('condition_gates');
    await del('approval_requests');
    await del('form_submissions');
    await del('user_relationships');

    // 2. Nested: diligence_items -> diligence_plans
    const { data: plans } = await supabase
      .from('diligence_plans')
      .select('id')
      .eq('company_id', companyId);
    if (plans && plans.length > 0) {
      const planIds = plans.map(p => p.id);
      const { error } = await supabase.from('diligence_items').delete().in('plan_id', planIds);
      if (error) console.error('Failed to delete diligence_items:', error);
    }
    await del('diligence_plans');

    // 3. Nested: workload_tasks -> workload_projects -> workload_areas
    const { data: areas } = await supabase
      .from('workload_areas')
      .select('id')
      .eq('company_id', companyId);
    if (areas && areas.length > 0) {
      const areaIds = areas.map(a => a.id);
      const { data: projects } = await supabase
        .from('workload_projects')
        .select('id')
        .in('area_id', areaIds);
      if (projects && projects.length > 0) {
        const projectIds = projects.map(p => p.id);
        const { error } = await supabase.from('workload_tasks').delete().in('project_id', projectIds);
        if (error) console.error('Failed to delete workload_tasks:', error);
        const { error: e2 } = await supabase.from('workload_projects').delete().in('id', projectIds);
        if (e2) console.error('Failed to delete workload_projects:', e2);
      }
    }
    await del('workload_areas');
  };

  const handleDelete = async (company: CompanyWithUsers) => {
    const isPartner = company.tag === 'partner';
    const msg = isPartner
      ? `Are you sure you want to permanently delete partner "${company.name}"?\n\nThis action cannot be undone.`
      : `Are you sure you want to permanently delete ${company.name}?\n\nThis will remove:\n• The company record\n• All ${company.user_count} users in this company\n• All associated data\n\nThis action cannot be undone.`;
    
    if (!confirm(msg)) return;

    try {
      // Clean up all company-scoped data first
      await cleanupCompanyData(company.id);

      if (!isPartner) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('company_id', company.id);

        if (profiles) {
          for (const profile of profiles) {
            const response = await supabase.functions.invoke('delete-user', {
              body: { user_id: profile.user_id },
            });
            if (response.error) {
              console.error('Error deleting user:', response.error);
            }
          }
        }
      }

      const { error: companyError } = await supabase
        .from('companies')
        .delete()
        .eq('id', company.id);

      if (companyError) throw companyError;

      toast({
        title: 'Success',
        description: isPartner ? 'Partner deleted successfully' : 'Company and all associated data deleted successfully',
      });

      fetchCompanies();
    } catch (error) {
      console.error('Error deleting company:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to delete company',
        variant: 'destructive',
      });
    }
  };

  const handleUserClick = (userId: string) => {
    navigate(`/admin/users/${userId}`);
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleDateString();
  };

  const getTierBadge = (tier: 'free' | 'tier1') => {
    if (tier === 'free') {
      return <Badge variant="secondary" className="text-xs">Free</Badge>;
    }
    return <Badge className="text-xs bg-primary">Tier 1</Badge>;
  };

  const getCompanyRoleBadge = (role: 'owner' | 'admin' | 'member' | null) => {
    if (!role) return <span className="text-muted-foreground text-xs">—</span>;
    const variants: Record<string, 'default' | 'secondary' | 'outline'> = {
      owner: 'default',
      admin: 'secondary',
      member: 'outline',
    };
    return <Badge variant={variants[role]} className="text-xs capitalize">{role}</Badge>;
  };

  const getAppRoleBadge = (role: 'admin' | 'user') => {
    if (role === 'admin') {
      return <Badge className="text-xs bg-amber-500 hover:bg-amber-600">Super Admin</Badge>;
    }
    return <span className="text-muted-foreground text-xs">User</span>;
  };

  const coreCompanies = companies.filter(c => c.tag !== 'partner');
  const partnerCompanies = companies.filter(c => c.tag === 'partner');

  if (isLoading) {
    return (
      <SettingsLayout sections={adminSections}>
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">Loading...</div>
        </div>
      </SettingsLayout>
    );
  }

  const renderCompanyTable = (list: CompanyWithUsers[]) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-8"></TableHead>
          <TableHead>Company</TableHead>
          <TableHead>Tier</TableHead>
          <TableHead>Users</TableHead>
          <TableHead>Created</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {list.length === 0 ? (
          <TableRow>
            <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
              No companies found
            </TableCell>
          </TableRow>
        ) : list.map((company) => {
          const isExpanded = expandedCompanies.has(company.id);
          return (
            <Collapsible key={company.id} open={isExpanded} onOpenChange={() => toggleCompany(company.id)} asChild>
              <>
                <TableRow className="cursor-pointer hover:bg-muted/50">
                  <TableCell className="w-8">
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => e.stopPropagation()}>
                        {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </Button>
                    </CollapsibleTrigger>
                  </TableCell>
                  <TableCell className="font-medium" onClick={() => toggleCompany(company.id)}>{company.name}</TableCell>
                  <TableCell onClick={() => toggleCompany(company.id)}>{getTierBadge(company.tier)}</TableCell>
                  <TableCell onClick={() => toggleCompany(company.id)}>{company.user_count}</TableCell>
                  <TableCell onClick={() => toggleCompany(company.id)}>{formatDate(company.created_at)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleImpersonate(company); }} title="Login as company owner" disabled={!company.owner_user_id}>
                        <UserCheck className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleViewCompany(company); }} disabled={!company.owner_profile_id}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleDelete(company); }} className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
                <CollapsibleContent asChild>
                  <tr>
                    <td colSpan={6} className="p-0">
                      <div className="bg-muted/30 border-t border-b px-8 py-4">
                        {company.users.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No users in this company</p>
                        ) : (
                          <Table>
                            <TableHeader>
                              <TableRow className="hover:bg-transparent">
                                <TableHead className="h-8 text-xs">Name</TableHead>
                                <TableHead className="h-8 text-xs">Email</TableHead>
                                <TableHead className="h-8 text-xs">Company Role</TableHead>
                                <TableHead className="h-8 text-xs">App Role</TableHead>
                                <TableHead className="h-8 text-xs">Last Login</TableHead>
                                <TableHead className="h-8 text-xs text-right">Actions</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {company.users.map((user) => (
                                <TableRow key={user.id} className="cursor-pointer hover:bg-muted/50" onClick={() => handleUserClick(user.id)}>
                                  <TableCell className="py-2 text-sm">{user.full_name || '—'}</TableCell>
                                  <TableCell className="py-2 text-sm text-muted-foreground">{user.email}</TableCell>
                                  <TableCell className="py-2">{getCompanyRoleBadge(user.company_role)}</TableCell>
                                  <TableCell className="py-2">{getAppRoleBadge(user.app_role)}</TableCell>
                                  <TableCell className="py-2 text-sm text-muted-foreground">{formatDate(user.last_login)}</TableCell>
                                  <TableCell className="py-2 text-right">
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); handleUserClick(user.id); }} title="View user profile">
                                      <Eye className="h-4 w-4" />
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}
                      </div>
                    </td>
                  </tr>
                </CollapsibleContent>
              </>
            </Collapsible>
          );
        })}
      </TableBody>
    </Table>
  );

  const renderPartnerTable = (list: CompanyWithUsers[]) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Company</TableHead>
          <TableHead>Industry</TableHead>
          <TableHead>Website</TableHead>
          <TableHead>Contact Email</TableHead>
          <TableHead>Created</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {list.length === 0 ? (
          <TableRow>
            <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
              No partners yet. Partners are created when vendors complete the Partnership Signup form.
            </TableCell>
          </TableRow>
        ) : list.map((company) => (
          <TableRow key={company.id}>
            <TableCell className="font-medium">
              <div className="flex items-center gap-2">
                {company.name}
                <Badge variant="outline" className="text-xs">Partner</Badge>
              </div>
            </TableCell>
            <TableCell className="text-muted-foreground">{company.industry || '—'}</TableCell>
            <TableCell>
              {company.website ? (
                <a href={company.website.startsWith('http') ? company.website : `https://${company.website}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary hover:underline text-sm">
                  <Globe className="h-3 w-3" />
                  {company.website.replace(/^https?:\/\//, '')}
                </a>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </TableCell>
            <TableCell className="text-muted-foreground">{company.contact_email || '—'}</TableCell>
            <TableCell className="text-muted-foreground">{formatDate(company.created_at)}</TableCell>
            <TableCell className="text-right">
              <Button variant="ghost" size="icon" onClick={() => handleDelete(company)} className="text-destructive hover:text-destructive">
                <Trash2 className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  return (
    <SettingsLayout sections={adminSections}>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Companies</h1>
        <Tabs defaultValue="companies">
          <TabsList>
            <TabsTrigger value="companies">Companies ({coreCompanies.length})</TabsTrigger>
            <TabsTrigger value="partners">Partners ({partnerCompanies.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="companies">
            <Card>
              <CardContent className="pt-6">
                {renderCompanyTable(coreCompanies)}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="partners">
            <Card>
              <CardContent className="pt-6">
                {renderPartnerTable(partnerCompanies)}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </SettingsLayout>
  );
}
