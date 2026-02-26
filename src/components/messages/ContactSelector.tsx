import { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

export interface SelectedContact {
  user_id: string;
  full_name: string | null;
  email: string;
  avatar_url: string | null;
}

interface ContactSelectorProps {
  selected: SelectedContact[];
  onSelect: (contacts: SelectedContact[]) => void;
}

export function ContactSelector({ selected, onSelect }: ContactSelectorProps) {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<SelectedContact[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch users when component mounts
  useEffect(() => {
    const fetchUsers = async () => {
      if (!user) return;
      
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('user_id, full_name, email, avatar_url')
          .neq('user_id', user.id)
          .order('full_name');

        if (error) throw error;
        setUsers(data || []);
      } catch (err) {
        console.error('Error fetching users:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, [user]);

  const filteredUsers = users.filter(u => {
    if (!search) return true;
    const searchLower = search.toLowerCase();
    return (
      u.full_name?.toLowerCase().includes(searchLower) ||
      u.email.toLowerCase().includes(searchLower)
    );
  });

  const getInitials = (contact: SelectedContact) => {
    return (contact.full_name || contact.email)
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const handleSelectUser = (contact: SelectedContact) => {
    // Don't add duplicates
    if (selected.some(c => c.user_id === contact.user_id)) return;
    onSelect([...selected, contact]);
    setSearch('');
    // Keep popover open for adding more
  };

  const handleRemoveUser = (userId: string) => {
    onSelect(selected.filter(c => c.user_id !== userId));
  };

  // Filter out already selected users
  const availableUsers = filteredUsers.filter(
    u => !selected.some(s => s.user_id === u.user_id)
  );

  // Show selected contacts as chips + search input
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-sm text-muted-foreground">To:</span>
      
      {/* Selected contacts as chips */}
      {selected.map(contact => (
        <Badge key={contact.user_id} variant="secondary" className="gap-1.5 pl-1 pr-1.5 py-1 h-auto">
          <Avatar className="h-5 w-5">
            <AvatarImage src={contact.avatar_url || undefined} />
            <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
              {getInitials(contact)}
            </AvatarFallback>
          </Avatar>
          <span className="text-sm">{contact.full_name || contact.email.split('@')[0]}</span>
          <button
            onClick={() => handleRemoveUser(contact.user_id)}
            className="ml-0.5 rounded-full hover:bg-muted p-0.5"
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
      ))}
      
      {/* Inline editable area with dropdown */}
      <Popover open={open} onOpenChange={setOpen} modal={false}>
        <PopoverTrigger asChild>
          <div 
            className="flex-1 min-w-[100px] cursor-text"
            onClick={() => {
              setOpen(true);
              setTimeout(() => inputRef.current?.focus(), 0);
            }}
          >
            <input
              ref={inputRef}
              placeholder={selected.length > 0 ? "Add more..." : "Type a name..."}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              className="w-full bg-transparent border-none outline-none text-sm placeholder:text-muted-foreground"
            />
          </div>
        </PopoverTrigger>
        <PopoverContent 
          className="w-[var(--radix-popover-trigger-width)] p-0" 
          align="start"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            // Don't close if clicking inside the input
            if (inputRef.current?.contains(e.target as Node)) {
              e.preventDefault();
            }
          }}
        >
          <ScrollArea className="max-h-[200px]">
            <div className="p-1">
              {loading ? (
                <div className="p-3 text-center text-sm text-muted-foreground">
                  Loading contacts...
                </div>
              ) : availableUsers.length === 0 ? (
                <div className="p-3 text-center text-sm text-muted-foreground">
                  {search ? 'No contacts found' : 'No more contacts available'}
                </div>
              ) : (
                availableUsers.map(contact => (
                  <button
                    key={contact.user_id}
                    onClick={() => handleSelectUser(contact)}
                    className={cn(
                      "w-full flex items-center gap-3 p-2 rounded-md text-left",
                      "hover:bg-accent transition-colors"
                    )}
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={contact.avatar_url || undefined} />
                      <AvatarFallback className="text-xs bg-primary/10 text-primary">
                        {getInitials(contact)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate text-sm">
                        {contact.full_name || contact.email.split('@')[0]}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {contact.email}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>
    </div>
  );
}
