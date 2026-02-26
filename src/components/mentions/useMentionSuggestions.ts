import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface MentionSuggestion {
  id: string;
  tag: string;
  name: string;
  avatarUrl?: string | null;
  type: 'team' | 'contact';
  subtitle?: string;
}

export function useMentionSuggestions(searchQuery: string) {
  const { user } = useAuth();
  const [companyId, setCompanyId] = useState<string | null>(null);

  // Get the user's company_id
  useEffect(() => {
    async function fetchCompanyId() {
      if (!user) return;
      const { data } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('user_id', user.id)
        .single();
      setCompanyId(data?.company_id || null);
    }
    fetchCompanyId();
  }, [user]);

  // Fetch team members (profiles in the same company with tags)
  const { data: teamMembers = [] } = useQuery({
    queryKey: ['mention-team-members', companyId],
    queryFn: async () => {
      if (!companyId) return [];

      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, tag, full_name, avatar_url, email')
        .eq('company_id', companyId)
        .not('tag', 'is', null);

      if (error) throw error;
      return data || [];
    },
    enabled: !!companyId,
  });

  // Fetch user's relationships with tags
  const { data: contacts = [] } = useQuery({
    queryKey: ['mention-contacts', user?.id],
    queryFn: async () => {
      if (!user) return [];

      const { data, error } = await supabase
        .from('user_relationships')
        .select('id, tag, name, avatar_url, company')
        .eq('user_id', user.id)
        .not('tag', 'is', null);

      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  // Combine and filter suggestions
  const suggestions = useMemo(() => {
    const query = searchQuery.toLowerCase();
    const results: MentionSuggestion[] = [];

    // Add team members
    teamMembers.forEach((member) => {
      if (
        member.tag &&
        (member.tag.toLowerCase().includes(query) ||
          (member.full_name?.toLowerCase().includes(query)))
      ) {
        results.push({
          id: member.user_id,
          tag: member.tag,
          name: member.full_name || member.email,
          avatarUrl: member.avatar_url,
          type: 'team',
          subtitle: 'Team member',
        });
      }
    });

    // Add contacts
    contacts.forEach((contact) => {
      if (
        contact.tag &&
        (contact.tag.toLowerCase().includes(query) ||
          contact.name.toLowerCase().includes(query))
      ) {
        results.push({
          id: contact.id,
          tag: contact.tag,
          name: contact.name,
          avatarUrl: contact.avatar_url,
          type: 'contact',
          subtitle: contact.company || 'Contact',
        });
      }
    });

    return results;
  }, [searchQuery, teamMembers, contacts]);

  const teamSuggestions = suggestions.filter((s) => s.type === 'team');
  const contactSuggestions = suggestions.filter((s) => s.type === 'contact');

  return {
    suggestions,
    teamSuggestions,
    contactSuggestions,
    isLoading: false,
  };
}

/**
 * Fetch mention data for unknown tags (e.g., pasted text)
 * Looks up profiles and relationships by tag
 */
export async function fetchMentionDataByTags(tags: string[]): Promise<MentionSuggestion[]> {
  if (tags.length === 0) return [];
  
  const results: MentionSuggestion[] = [];
  
  // Fetch from profiles (team members)
  const { data: profiles } = await supabase
    .from('profiles')
    .select('user_id, tag, full_name, avatar_url, email')
    .in('tag', tags);
  
  if (profiles) {
    profiles.forEach((p) => {
      if (p.tag) {
        results.push({
          id: p.user_id,
          tag: p.tag,
          name: p.full_name || p.email,
          avatarUrl: p.avatar_url,
          type: 'team',
          subtitle: 'Team member',
        });
      }
    });
  }
  
  // Fetch from relationships (contacts)
  const { data: contacts } = await supabase
    .from('user_relationships')
    .select('id, tag, name, avatar_url, company')
    .in('tag', tags);
  
  if (contacts) {
    contacts.forEach((c) => {
      if (c.tag) {
        results.push({
          id: c.id,
          tag: c.tag,
          name: c.name,
          avatarUrl: c.avatar_url,
          type: 'contact',
          subtitle: c.company || 'Contact',
        });
      }
    });
  }
  
  return results;
}
