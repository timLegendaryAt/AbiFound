import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { UserPlus, Loader2, MoreHorizontal, Pencil, Trash2, Mail } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { format } from 'date-fns';

type CompanyRole = 'owner' | 'admin' | 'member';

interface TeamMember {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  company_role: CompanyRole;
  last_login: string | null;
  created_at: string;
}

export default function SettingsTeam() {
  const { user, company, companyRole } = useAuth();
  const { toast } = useToast();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<CompanyRole>('member');
  const [editRole, setEditRole] = useState<CompanyRole>('member');
  const [reinvitingId, setReinvitingId] = useState<string | null>(null);

  const canInvite = companyRole === 'owner' || companyRole === 'admin';
  const canManageRoles = companyRole === 'owner';

  const fetchTeamMembers = async () => {
    if (!company?.id) {
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, user_id, email, full_name, company_role, last_login, created_at')
        .eq('company_id', company.id)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setMembers((data || []) as TeamMember[]);
    } catch (error) {
      console.error('Error fetching team members:', error);
      toast({ title: 'Error', description: 'Failed to load team members', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTeamMembers();
  }, [company?.id]);

  const handleInvite = async () => {
    if (!inviteEmail.trim()) {
      toast({ title: 'Error', description: 'Please enter an email address', variant: 'destructive' });
      return;
    }

    setIsInviting(true);
    try {
      const { data, error } = await supabase.functions.invoke('invite-team-member', {
        body: { action: 'invite', email: inviteEmail.trim().toLowerCase(), role: inviteRole },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || 'Failed to invite user');

      toast({ title: 'Success', description: `Invited ${inviteEmail} as ${inviteRole}` });
      setInviteDialogOpen(false);
      setInviteEmail('');
      setInviteRole('member');
      fetchTeamMembers();
    } catch (error: any) {
      console.error('Error inviting team member:', error);
      toast({ title: 'Error', description: error.message || 'Failed to invite team member', variant: 'destructive' });
    } finally {
      setIsInviting(false);
    }
  };

  const handleUpdateRole = async () => {
    if (!selectedMember) return;

    try {
      const { data, error } = await supabase.functions.invoke('invite-team-member', {
        body: { action: 'update-role', target_user_id: selectedMember.user_id, role: editRole },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || 'Failed to update role');

      toast({ title: 'Success', description: `Updated ${selectedMember.full_name || selectedMember.email}'s role to ${editRole}` });
      setEditDialogOpen(false);
      setSelectedMember(null);
      fetchTeamMembers();
    } catch (error: any) {
      console.error('Error updating role:', error);
      toast({ title: 'Error', description: error.message || 'Failed to update role', variant: 'destructive' });
    }
  };

  const handleRemoveMember = async () => {
    if (!selectedMember) return;

    try {
      const { data, error } = await supabase.functions.invoke('invite-team-member', {
        body: { action: 'remove', target_user_id: selectedMember.user_id },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || 'Failed to remove member');

      toast({ title: 'Success', description: `Removed ${selectedMember.full_name || selectedMember.email} from the team` });
      setDeleteDialogOpen(false);
      setSelectedMember(null);
      fetchTeamMembers();
    } catch (error: any) {
      console.error('Error removing member:', error);
      toast({ title: 'Error', description: error.message || 'Failed to remove member', variant: 'destructive' });
    }
  };

  const handleReinvite = async (member: TeamMember) => {
    setReinvitingId(member.id);
    try {
      const { data, error } = await supabase.functions.invoke('invite-team-member', {
        body: { action: 'reinvite', email: member.email },
      });
      if (error) throw error;
      if (!data.success) throw new Error(data.error || 'Failed to re-send invite');
      toast({ title: 'Success', description: `Re-sent invite to ${member.email}` });
    } catch (error: any) {
      console.error('Error re-inviting:', error);
      toast({ title: 'Error', description: error.message || 'Failed to re-send invite', variant: 'destructive' });
    } finally {
      setReinvitingId(null);
    }
  };

  const getRoleBadgeVariant = (role: CompanyRole) => {
    switch (role) {
      case 'owner': return 'default';
      case 'admin': return 'secondary';
      default: return 'outline';
    }
  };

  const openEditDialog = (member: TeamMember) => {
    setSelectedMember(member);
    setEditRole(member.company_role);
    setEditDialogOpen(true);
  };

  const openDeleteDialog = (member: TeamMember) => {
    setSelectedMember(member);
    setDeleteDialogOpen(true);
  };

  if (!company) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Team</h1>
        <div className="text-center py-8 text-muted-foreground">
          You must belong to a company to manage team members.
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Team</h1>
            <p className="text-muted-foreground mt-1">Manage your company's team members</p>
          </div>
          {canInvite && (
            <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="h-4 w-4 mr-2" />
                  Invite
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Invite Team Member</DialogTitle>
                  <DialogDescription>
                    Send an invitation to join {company.name}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="colleague@company.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role">Role</Label>
                    <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as CompanyRole)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="member">Member</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                        {companyRole === 'owner' && (
                          <SelectItem value="owner">Owner</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setInviteDialogOpen(false)}>Cancel</Button>
                  <Button onClick={handleInvite} disabled={isInviting}>
                    {isInviting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Invite
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : members.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">No team members found.</div>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Last Login</TableHead>
                  {canInvite && <TableHead className="w-[50px]"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">{member.full_name || '-'}</TableCell>
                    <TableCell>{member.email}</TableCell>
                    <TableCell>
                      <Badge variant={getRoleBadgeVariant(member.company_role)}>{member.company_role}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {member.last_login ? format(new Date(member.last_login), 'MMM d, yyyy') : 'Never'}
                    </TableCell>
                    {canInvite && (
                      <TableCell>
                        {member.user_id !== user?.id && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {!member.last_login && (
                                <DropdownMenuItem onClick={() => handleReinvite(member)} disabled={reinvitingId === member.id}>
                                  {reinvitingId === member.id ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Mail className="h-4 w-4 mr-2" />}
                                  Re-send Invite
                                </DropdownMenuItem>
                              )}
                              {canManageRoles && (
                                <>
                                  <DropdownMenuItem onClick={() => openEditDialog(member)}>
                                    <Pencil className="h-4 w-4 mr-2" />Change Role
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => openDeleteDialog(member)} className="text-destructive">
                                    <Trash2 className="h-4 w-4 mr-2" />Remove
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Role</DialogTitle>
            <DialogDescription>Update the role for {selectedMember?.full_name || selectedMember?.email}</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="edit-role">Role</Label>
            <Select value={editRole} onValueChange={(v) => setEditRole(v as CompanyRole)}>
              <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="member">Member</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="owner">Owner</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdateRole}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Team Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove <strong>{selectedMember?.full_name || selectedMember?.email}</strong> from the team? They will lose access to all company resources.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemoveMember} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
