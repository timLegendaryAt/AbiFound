import { cn } from "@/lib/utils";
import { formatTimeRange } from "@/lib/formatTimeRange";
import type { TemporalEntity } from "@/types/calendar";

interface EventCardProps {
  entity: TemporalEntity;
  onClick?: () => void;
  compact?: boolean;
}

export function EventCard({ entity, onClick, compact = false }: EventCardProps) {
  const color = entity.metadata?.color || "hsl(var(--primary))";

  if (compact) {
    return (
      <div
        onClick={onClick}
        className="text-xs px-1 py-0.5 rounded truncate cursor-pointer transition-opacity hover:opacity-80"
        style={{ backgroundColor: color, color: "white" }}
        title={entity.title}
      >
        {entity.title}
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={cn(
        "rounded-md px-2 py-1 cursor-pointer transition-all hover:scale-[1.02] hover:shadow-md",
        entity.status === "completed" && "opacity-60 line-through"
      )}
      style={{ backgroundColor: color, color: "white" }}
    >
      <div className="font-medium text-sm truncate">{entity.title}</div>
      {!entity.allDay && (
        <div className="text-xs opacity-80">
          {formatTimeRange(entity.startAt, entity.endAt)}
        </div>
      )}
      {entity.metadata?.relatedCompanyName && (
        <div className="text-xs opacity-80 truncate">
          {entity.metadata.relatedCompanyName}
        </div>
      )}
    </div>
  );
}
