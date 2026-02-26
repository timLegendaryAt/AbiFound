import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Video, ExternalLink, X } from "lucide-react";
import type { ConferencingInfo, ConferencingProvider } from "@/types/calendar";

interface ConferencingSelectorProps {
  value: ConferencingInfo | undefined;
  onChange: (info: ConferencingInfo | null) => void;
  disabled?: boolean;
}

export function ConferencingSelector({ value, onChange, disabled }: ConferencingSelectorProps) {
  const handleSelectProvider = (provider: ConferencingProvider) => {
    const url = prompt(`Enter ${provider === "zoom" ? "Zoom" : "Google Meet"} URL:`);
    if (url) onChange({ provider, url });
  };

  const getProviderLabel = (provider: ConferencingProvider) => provider === "zoom" ? "Zoom" : "Google Meet";

  if (value) {
    return (
      <div className="flex items-center gap-2">
        <Badge variant="secondary" className="flex items-center gap-1.5 pr-1">
          <Video className="h-4 w-4" />
          <span>{getProviderLabel(value.provider)}</span>
          <a href={value.url} target="_blank" rel="noopener noreferrer" className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20" onClick={(e) => e.stopPropagation()}>
            <ExternalLink className="h-3 w-3" />
          </a>
          {!disabled && (
            <button type="button" onClick={() => onChange(null)} className="rounded-full p-0.5 hover:bg-muted-foreground/20">
              <X className="h-3 w-3" />
            </button>
          )}
        </Badge>
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <span className={`text-sm text-muted-foreground ${!disabled ? "cursor-pointer hover:bg-muted/50 rounded px-2 py-1 -mx-2" : ""}`}>Conferencing</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="z-[150]">
        <DropdownMenuItem onClick={() => handleSelectProvider("google_meet")}>Google Meet</DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleSelectProvider("zoom")}>Zoom Meeting</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
