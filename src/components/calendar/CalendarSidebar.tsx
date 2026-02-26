import { useState, useEffect, useRef } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, ChevronRight, MoreVertical, Settings, Check } from "lucide-react";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { useGoogleCalendarConnection } from "@/hooks/useGoogleCalendarConnection";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { SourceFilter } from "@/hooks/useTemporalEntityRegistry";
import type { SourceType } from "@/types/calendar";

const COLOR_OPTIONS = [
  { name: "Red", value: "hsl(0 72% 51%)" },
  { name: "Orange", value: "hsl(25 95% 53%)" },
  { name: "Yellow", value: "hsl(45 93% 47%)" },
  { name: "Green", value: "hsl(142 71% 45%)" },
  { name: "Blue", value: "hsl(217 91% 60%)" },
  { name: "Purple", value: "hsl(262 83% 58%)" },
  { name: "Gray", value: "hsl(215 14% 50%)" },
];

interface CalendarSidebarProps {
  sourceFilters: SourceFilter[];
  onSourceToggle: (sourceType: SourceType) => void;
  onSourceColorChange: (sourceType: SourceType, color: string) => void;
  onNewEvent: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenSettings: () => void;
}

export function CalendarSidebar({
  sourceFilters,
  onSourceToggle,
  onSourceColorChange,
  onNewEvent,
  searchQuery,
  onSearchChange,
  onOpenSettings,
}: CalendarSidebarProps) {
  const { isConnected, isExpired, isLoading, email, domain, invalidate } = useGoogleCalendarConnection();
  const { company } = useAuth();
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const renameHandledRef = useRef(false);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setCurrentUserId(user.id);
    });
  }, []);

  // One-time backfill: trigger sync to populate missing email
  useEffect(() => {
    if (isConnected && !email && company?.id) {
      const today = new Date().toISOString().split("T")[0];
      supabase.functions
        .invoke("google-calendar-sync", {
          body: { companyId: company.id, startDate: today, endDate: today },
        })
        .then(() => invalidate());
    }
  }, [isConnected, email, company?.id, invalidate]);

  useEffect(() => {
    if (company?.id && currentUserId) {
      const saved = localStorage.getItem(`gcal-display-name-${company.id}-${currentUserId}`);
      if (saved) setDisplayName(saved);
    }
  }, [company?.id, currentUserId]);

  const handleRename = (newName: string) => {
    if (renameHandledRef.current) return;
    renameHandledRef.current = true;
    setDisplayName(newName);
    if (company?.id && currentUserId) {
      localStorage.setItem(`gcal-display-name-${company.id}-${currentUserId}`, newName);
    }
    setIsRenaming(false);
  };

  const handleConnect = async () => {
    if (!company?.id) {
      toast.error("No company found");
      return;
    }
    setIsConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke("google-oauth-start", {
        body: { companyId: company.id },
      });
      if (error || !data?.authUrl) {
        toast.error("Failed to initiate Google connection");
        setIsConnecting(false);
        return;
      }
      window.location.href = data.authUrl;
    } catch {
      toast.error("Failed to connect to Google");
      setIsConnecting(false);
    }
  };

  const domainLabel = displayName || (domain
    ? domain.split(".")[0].charAt(0).toUpperCase() + domain.split(".")[0].slice(1)
    : "Google");

  return (
    <div className="w-[272px] border-r bg-muted/30 flex flex-col">
      <div className="px-4 pt-4 pb-3 border-b space-y-3 flex-shrink-0">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Calendar</h2>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={onNewEvent}>
              <Plus className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={onOpenSettings}>
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search events..."
            className="h-9 pl-9 text-sm bg-muted/30 border-border/30 rounded-full placeholder:text-muted-foreground/50 focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:border-border/50"
          />
        </div>
      </div>

      <div className="flex-1 overflow-hidden p-4">
        <h2 className="font-medium text-sm text-muted-foreground mb-3">Sources</h2>
        <ScrollArea className="h-full">
          <div className="space-y-1">
            {sourceFilters.map((source) => (
              <div key={source.sourceType} className="group flex items-center gap-2 py-1 px-1 rounded-md hover:bg-muted/50">
                <Checkbox
                  id={source.sourceType}
                  checked={source.enabled}
                  onCheckedChange={() => onSourceToggle(source.sourceType)}
                  className="border-2"
                  style={{
                    borderColor: source.color,
                    backgroundColor: source.enabled ? source.color : "transparent",
                  }}
                />
                <Label htmlFor={source.sourceType} className="text-sm cursor-pointer flex-1">{source.displayName}</Label>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity rounded-full">
                      <MoreVertical className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-popover z-50">
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>
                        <span className="inline-block w-3 h-3 rounded-full mr-2 shrink-0" style={{ backgroundColor: source.color }} />
                        Color
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent className="bg-popover">
                        {COLOR_OPTIONS.map((opt) => (
                          <DropdownMenuItem key={opt.name} onClick={() => onSourceColorChange(source.sourceType, opt.value)} className="flex items-center gap-2">
                            <span className="inline-block w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: opt.value }} />
                            <span className="flex-1">{opt.name}</span>
                            {source.color === opt.value && <Check className="h-3.5 w-3.5 text-foreground" />}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Accounts section */}
      <div className="mt-auto flex-shrink-0 border-t p-4">
        <h2 className="font-medium text-sm text-muted-foreground mb-3">Accounts</h2>
        {isLoading ? (
          <p className="text-xs text-muted-foreground">Loading...</p>
        ) : isConnected ? (
          <Collapsible open={isAccountOpen} onOpenChange={setIsAccountOpen}>
            <div className="group flex items-center justify-between">
              <CollapsibleTrigger className="flex items-center gap-1.5 text-sm font-medium hover:text-foreground transition-colors">
                <ChevronRight
                  className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${isAccountOpen ? "rotate-90" : ""}`}
                />
                {isRenaming ? (
                  <Input
                    autoFocus
                    defaultValue={domainLabel}
                    className="h-7 text-xs rounded-full w-32"
                    onClick={(e) => e.stopPropagation()}
                    onBlur={(e) => handleRename(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleRename((e.target as HTMLInputElement).value);
                      if (e.key === "Escape") setIsRenaming(false);
                    }}
                  />
                ) : (
                  domainLabel
                )}
              </CollapsibleTrigger>
              {!isRenaming && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity rounded-full"
                    >
                      <MoreVertical className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-popover z-50">
                    <DropdownMenuItem onClick={() => { renameHandledRef.current = false; setIsRenaming(true); }}>
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onOpenSettings}>
                      Manage calendar account
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
            <CollapsibleContent className="mt-1.5 ml-5">
              <span className="text-xs text-muted-foreground">{email}</span>
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start rounded-full text-xs"
            onClick={handleConnect}
            disabled={isConnecting}
          >
            {isExpired ? "Reconnect Google" : "Connect Google Calendar"}
          </Button>
        )}
      </div>
    </div>
  );
}
