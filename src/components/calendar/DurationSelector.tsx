import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { DURATION_PRESETS } from "@/types/calendar";
import { useState } from "react";

interface DurationSelectorProps {
  value: number | undefined;
  onChange: (minutes: number) => void;
  disabled?: boolean;
}

export function DurationSelector({ value, onChange, disabled }: DurationSelectorProps) {
  const [isCustom, setIsCustom] = useState(false);
  const [customHours, setCustomHours] = useState("");
  const [customMinutes, setCustomMinutes] = useState("");

  const selectedPreset = DURATION_PRESETS.find(p => p.value === value);
  const displayValue = selectedPreset ? String(value) : value ? "custom" : "";

  const handlePresetChange = (val: string) => {
    if (val === "custom") {
      setIsCustom(true);
      if (value) { setCustomHours(String(Math.floor(value / 60))); setCustomMinutes(String(value % 60)); }
    } else {
      setIsCustom(false);
      onChange(Number(val));
    }
  };

  const handleCustomChange = () => {
    const total = (parseInt(customHours) || 0) * 60 + (parseInt(customMinutes) || 0);
    if (total > 0) onChange(total);
  };

  const formatDuration = (minutes: number | undefined): string => {
    if (!minutes) return "No duration";
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m} min`;
    if (m === 0) return h === 1 ? "1 hour" : `${h} hours`;
    return `${h}h ${m}m`;
  };

  if (isCustom) {
    return (
      <div className="flex items-center gap-2">
        <Input type="number" min="0" max="23" placeholder="0" value={customHours} onChange={(e) => setCustomHours(e.target.value)} onBlur={handleCustomChange} className="w-16" disabled={disabled} />
        <span className="text-sm text-muted-foreground">h</span>
        <Input type="number" min="0" max="59" placeholder="0" value={customMinutes} onChange={(e) => setCustomMinutes(e.target.value)} onBlur={handleCustomChange} className="w-16" disabled={disabled} />
        <span className="text-sm text-muted-foreground">m</span>
        <button type="button" onClick={() => setIsCustom(false)} className="text-xs text-muted-foreground hover:text-foreground">Presets</button>
      </div>
    );
  }

  return (
    <Select value={displayValue} onValueChange={handlePresetChange} disabled={disabled}>
      <SelectTrigger className="w-[140px]">
        <SelectValue placeholder="Duration">{value ? formatDuration(value) : "Duration"}</SelectValue>
      </SelectTrigger>
      <SelectContent className="z-[150]">
        {DURATION_PRESETS.map(p => <SelectItem key={p.value} value={String(p.value)}>{p.label}</SelectItem>)}
        <SelectItem value="custom">Custom...</SelectItem>
      </SelectContent>
    </Select>
  );
}
