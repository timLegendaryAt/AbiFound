import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRelationships } from "@/hooks/useRelationships";
import { useCompanyMembers } from "@/hooks/useCompanyMembers";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ChevronsUpDown, User, Users } from "lucide-react";

export interface ContactSelection {
  source: "team" | "relationship";
  id: string;
  name: string;
  email?: string | null;
  avatarUrl?: string | null;
  userId?: string; // for team members
  relationshipId?: string; // for relationships
}

interface RelationshipContactPickerProps {
  onSelect: (contact: ContactSelection) => void;
  selectedContact: ContactSelection | null;
}

export function RelationshipContactPicker({
  onSelect,
  selectedContact,
}: RelationshipContactPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { user } = useAuth();
  const { relationships, isLoading: relLoading } = useRelationships("all");
  const { data: members, isLoading: membersLoading } = useCompanyMembers();

  const teamMembers = useMemo(() => {
    if (!members || !user) return [];
    return members
      .filter((m: any) => m.user_id !== user.id)
      .map((m: any) => ({
        source: "team" as const,
        id: `team-${m.user_id}`,
        name: m.full_name || m.email,
        email: m.email,
        avatarUrl: m.avatar_url,
        userId: m.user_id,
      }));
  }, [members, user]);

  const contacts = useMemo(() => {
    if (!relationships) return [];
    return relationships.map((r) => ({
      source: "relationship" as const,
      id: `rel-${r.id}`,
      name: r.name,
      email: r.email,
      avatarUrl: r.avatar_url,
      relationshipId: r.id,
      type: r.type,
      company: r.company,
    }));
  }, [relationships]);

  const getInitials = (name: string) =>
    name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          {selectedContact ? (
            <span className="flex items-center gap-2">
              <Avatar className="h-5 w-5">
                <AvatarImage src={selectedContact.avatarUrl || undefined} />
                <AvatarFallback className="text-[10px]">
                  {getInitials(selectedContact.name)}
                </AvatarFallback>
              </Avatar>
              {selectedContact.name}
            </span>
          ) : (
            <span className="text-muted-foreground">Search contacts...</span>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search by name or email..."
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty>
              {relLoading || membersLoading ? "Loading..." : "No contacts found."}
            </CommandEmpty>

            {teamMembers.filter(
              (t) =>
                !search ||
                t.name.toLowerCase().includes(search.toLowerCase()) ||
                t.email?.toLowerCase().includes(search.toLowerCase())
            ).length > 0 && (
              <CommandGroup heading="Team">
                {teamMembers
                  .filter(
                    (t) =>
                      !search ||
                      t.name.toLowerCase().includes(search.toLowerCase()) ||
                      t.email?.toLowerCase().includes(search.toLowerCase())
                  )
                  .map((t) => (
                    <CommandItem
                      key={t.id}
                      value={t.id}
                      onSelect={() => {
                        onSelect(t);
                        setOpen(false);
                        setSearch("");
                      }}
                      className="flex items-center gap-3 py-2"
                    >
                      <Avatar className="h-7 w-7">
                        <AvatarImage src={t.avatarUrl || undefined} />
                        <AvatarFallback className="text-xs">
                          {getInitials(t.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium truncate">{t.name}</span>
                        {t.email && (
                          <span className="text-xs text-muted-foreground truncate">
                            {t.email}
                          </span>
                        )}
                      </div>
                      <Badge variant="secondary" className="ml-auto text-[10px] shrink-0">
                        <Users className="h-3 w-3 mr-1" />
                        Team
                      </Badge>
                    </CommandItem>
                  ))}
              </CommandGroup>
            )}

            {contacts.filter(
              (c) =>
                !search ||
                c.name.toLowerCase().includes(search.toLowerCase()) ||
                c.email?.toLowerCase().includes(search.toLowerCase()) ||
                c.company?.toLowerCase().includes(search.toLowerCase())
            ).length > 0 && (
              <CommandGroup heading="Contacts">
                {contacts
                  .filter(
                    (c) =>
                      !search ||
                      c.name.toLowerCase().includes(search.toLowerCase()) ||
                      c.email?.toLowerCase().includes(search.toLowerCase()) ||
                      c.company?.toLowerCase().includes(search.toLowerCase())
                  )
                  .map((c) => (
                    <CommandItem
                      key={c.id}
                      value={c.id}
                      onSelect={() => {
                        onSelect({
                          source: "relationship",
                          id: c.id,
                          name: c.name,
                          email: c.email,
                          avatarUrl: c.avatarUrl,
                          relationshipId: c.relationshipId,
                        });
                        setOpen(false);
                        setSearch("");
                      }}
                      className="flex items-center gap-3 py-2"
                    >
                      <Avatar className="h-7 w-7">
                        <AvatarImage src={c.avatarUrl || undefined} />
                        <AvatarFallback className="text-xs">
                          {getInitials(c.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium truncate">{c.name}</span>
                        <span className="text-xs text-muted-foreground truncate">
                          {c.company || c.email || c.type}
                        </span>
                      </div>
                      <Badge variant="outline" className="ml-auto text-[10px] capitalize shrink-0">
                        <User className="h-3 w-3 mr-1" />
                        {c.type}
                      </Badge>
                    </CommandItem>
                  ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
