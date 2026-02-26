import { format, isToday, isYesterday } from "date-fns";
import { cn } from "@/lib/utils";

interface DateSeparatorProps {
  date: Date;
  isFirst?: boolean;
}

export function DateSeparator({ date, isFirst }: DateSeparatorProps) {
  const formatDateLabel = (d: Date) => {
    if (isToday(d)) return "Today";
    if (isYesterday(d)) return "Yesterday";
    return format(d, "MMMM d, yyyy");
  };

  return (
    <div className={cn("flex items-center gap-3 my-2 py-1", isFirst && "mt-0")}>
      <div className="flex-1 h-px bg-border" />
      <span className="text-xs text-muted-foreground font-medium bg-background border rounded-full px-3 py-1 shadow-sm shrink-0">
        {formatDateLabel(date)}
      </span>
      <div className="flex-1 h-px bg-border" />
    </div>
  );
}
