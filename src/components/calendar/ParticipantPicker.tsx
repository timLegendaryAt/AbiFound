import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { X, Plus, User, Mail, Check, HelpCircle } from "lucide-react";
import { useCompanyMembers } from "@/hooks/useCompanyMembers";
import { useRelationships } from "@/hooks/useRelationships";
import type { CalendarEventParticipant } from "@/types/calendar";

export interface StagedParticipant {
  email: string;
  name?: string;
  user_id?: string;
}

interface ParticipantPickerProps {
  // Edit mode: real participants from DB
  participants?: CalendarEventParticipant[];
  onAdd: (data: { user_id?: string; email: string; name?: string }) => void;
  onRemove: (id: string) => void;
  disabled?: boolean;
  isAdding?: boolean;
  // Create mode / staging
  staged?: StagedParticipant[];
  onStagedRemove?: (email: string) => void;
}

export function ParticipantPicker({
  participants = [],
  onAdd,
  onRemove,
  disabled,
  isAdding,
  staged,
  onStagedRemove,
}: ParticipantPickerProps) {
  const [open, setOpen] = useState(false);
  const [externalEmail, setExternalEmail] = useState("");
  const [showExternalInput, setShowExternalInput] = useState(false);
  const { data: members = [] } = useCompanyMembers();
  const { relationships } = useRelationships();
  const inputRef = useRef<HTMLInputElement>(null);

  const isStaging = staged !== undefined;

  // Collect all emails already added (either DB or staged)
  const allEmails = new Set([
    ...participants.map(p => p.email.toLowerCase()),
    ...(staged || []).map(p => p.email.toLowerCase()),
  ]);

  const availableMembers = members.filter(m => !allEmails.has((m.email || "").toLowerCase()));

  // Relationships with emails not already added
  const availableRelationships = (relationships || [])
    .filter(r => r.email && !allEmails.has(r.email.toLowerCase()))
    .map(r => ({
      id: r.id,
      email: r.email || "",
      name: r.name || "",
    }));

  const handleAddMember = (member: typeof members[0]) => {
    onAdd({ user_id: member.user_id, email: member.email || "", name: member.full_name || undefined });
    setOpen(false);
  };

  const handleAddRelationship = (rel: typeof availableRelationships[0]) => {
    onAdd({ email: rel.email, name: rel.name || undefined });
    setOpen(false);
  };

  const handleAddExternal = () => {
    if (!externalEmail.trim()) return;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(externalEmail)) return;
    if (allEmails.has(externalEmail.toLowerCase())) {
      setExternalEmail("");
      setShowExternalInput(false);
      return;
    }
    onAdd({ email: externalEmail.toLowerCase() });
    setExternalEmail("");
    setShowExternalInput(false);
    setOpen(false);
  };

  useEffect(() => { if (showExternalInput && inputRef.current) inputRef.current.focus(); }, [showExternalInput]);

  const getStatusColor = (status: string) => {
    if (status === "accepted") return "bg-green-100 text-green-800";
    if (status === "declined") return "bg-red-100 text-red-800";
    return "bg-muted text-muted-foreground";
  };

  const displayParticipants = isStaging ? staged! : participants;
  const hasParticipants = displayParticipants.length > 0;

  const getStatusIcon = (status?: string) => {
    if (status === "accepted") return <Check className="h-3 w-3" />;
    if (status === "declined") return <X className="h-3 w-3" />;
    return <HelpCircle className="h-3 w-3" />;
  };

  const renderBadge = (
    key: string,
    email: string,
    name?: string | null,
    isOrganizer?: boolean,
    statusColor?: string,
    onRemoveClick?: () => void,
    status?: string
  ) => (
    <Badge
      key={key}
      variant="secondary"
      className={`flex items-center gap-1 pr-1 ${statusColor || "bg-muted text-muted-foreground"}`}
    >
      {getStatusIcon(status)}
      <span className="max-w-[150px] truncate">{name || email}</span>
      {isOrganizer && <span className="text-xs opacity-60">(organizer)</span>}
      {!disabled && !isOrganizer && onRemoveClick && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onRemoveClick(); }}
          className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </Badge>
  );

  return (
    <div className="flex-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          {hasParticipants ? (
            <div className="flex flex-wrap items-center gap-2 cursor-pointer">
              {isStaging
                ? staged!.map((p) =>
                    renderBadge(p.email, p.email, p.name, false, undefined, () => onStagedRemove?.(p.email), "pending")
                  )
                : (participants as CalendarEventParticipant[]).map((p) =>
                    renderBadge(p.id, p.email, p.name, p.is_organizer, getStatusColor(p.status), () => onRemove(p.id), p.status)
                  )
              }
              {!disabled && (
                <button type="button" className="text-muted-foreground hover:text-foreground" disabled={isAdding}>
                  <Plus className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <span className={`text-sm text-muted-foreground ${!disabled ? "cursor-pointer hover:bg-muted/50 rounded px-2 py-1 -mx-2" : ""}`}>
              Participants
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent className="w-[280px] p-0 z-[200]" align="start" sideOffset={4}>
          {showExternalInput ? (
            <div className="p-3 space-y-2">
              <p className="text-sm font-medium">Add external participant</p>
              <Input
                ref={inputRef}
                type="email"
                placeholder="email@example.com"
                value={externalEmail}
                onChange={(e) => setExternalEmail(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddExternal(); } }}
              />
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={handleAddExternal} disabled={!externalEmail.trim()}>Add</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => { setShowExternalInput(false); setExternalEmail(""); }}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Command>
              <CommandInput placeholder="Search..." />
              <CommandList className="max-h-[250px] overflow-y-auto">
                <CommandEmpty>No results found.</CommandEmpty>
                {availableRelationships.length > 0 && (
                  <CommandGroup heading="Relationships">
                    {availableRelationships.map((rel) => (
                      <CommandItem
                        key={rel.id}
                        value={`${rel.name} ${rel.email}`}
                        onSelect={() => handleAddRelationship(rel)}
                        className="cursor-pointer"
                      >
                        <User className="mr-2 h-4 w-4" />
                        <div className="flex flex-col">
                          <span>{rel.name || rel.email}</span>
                          {rel.name && <span className="text-xs text-muted-foreground">{rel.email}</span>}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                {availableMembers.length > 0 && (
                  <CommandGroup heading="Team Members">
                    {availableMembers.map((m) => (
                      <CommandItem
                        key={m.user_id}
                        value={m.full_name || m.email || ""}
                        onSelect={() => handleAddMember(m)}
                        className="cursor-pointer"
                      >
                        <User className="mr-2 h-4 w-4" />
                        <div className="flex flex-col">
                          <span>{m.full_name || "Unknown"}</span>
                          <span className="text-xs text-muted-foreground">{m.email}</span>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                <CommandGroup>
                  <CommandItem onSelect={() => setShowExternalInput(true)} className="cursor-pointer">
                    <Mail className="mr-2 h-4 w-4" />
                    Add external email...
                  </CommandItem>
                </CommandGroup>
              </CommandList>
            </Command>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
