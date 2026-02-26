import { useDraggable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import { formatTimeRange } from "@/lib/formatTimeRange";
import type { TemporalEntity } from "@/types/calendar";

interface DraggableEventCardProps {
  entity: TemporalEntity;
  onClick?: () => void;
  compact?: boolean;
  positioned?: boolean;
  isOverlay?: boolean;
}

export function DraggableEventCard({ entity, onClick, compact = false, positioned = false, isOverlay = false }: DraggableEventCardProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: entity.id,
    data: { entity },
    disabled: entity.isReadOnly,
  });

  const color = entity.metadata?.color || "hsl(var(--primary))";

  if (compact) {
    return (
      <div
        ref={!isOverlay ? setNodeRef : undefined}
        {...(!isOverlay && !entity.isReadOnly ? { ...listeners, ...attributes } : {})}
      style={{ backgroundColor: color, color: "white", borderRadius: "6px" }}
        className={cn(
          "text-xs px-1 py-0.5 cursor-pointer flex items-center gap-1 min-w-0 max-w-full",
          !isDragging && !isOverlay && "transition-opacity hover:opacity-80",
          isDragging && !isOverlay && "opacity-40",
          isOverlay && "shadow-lg opacity-90",
          entity.isReadOnly && "cursor-default"
        )}
        title={entity.title}
        onClick={(e) => { e.stopPropagation(); onClick?.(); }}
      >
        <span className="truncate">{entity.title}</span>
      </div>
    );
  }

  if (positioned) {
    return (
      <div
        ref={!isOverlay ? setNodeRef : undefined}
        {...(!isOverlay && !entity.isReadOnly ? { ...listeners, ...attributes } : {})}
      style={{ backgroundColor: color, color: "white", borderRadius: "6px", height: "calc(100% - 3px)" }}
        className={cn(
          "px-2 py-1 cursor-pointer overflow-hidden",
          !isDragging && !isOverlay && "transition-all hover:brightness-110",
          entity.status === "completed" && "opacity-60 line-through",
          isDragging && !isOverlay && "opacity-40",
          isOverlay && "shadow-lg opacity-90",
          entity.isReadOnly && "cursor-default"
        )}
        onClick={(e) => { e.stopPropagation(); onClick?.(); }}
      >
        <div className="flex flex-col h-full">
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
      </div>
    );
  }

  return (
    <div
      ref={!isOverlay ? setNodeRef : undefined}
      {...(!isOverlay && !entity.isReadOnly ? { ...listeners, ...attributes } : {})}
      style={{ backgroundColor: color, color: "white", borderRadius: "6px" }}
      className={cn(
        "px-2 py-1 cursor-pointer",
        !isDragging && !isOverlay && "transition-all hover:scale-[1.02] hover:shadow-md",
        entity.status === "completed" && "opacity-60 line-through",
        isDragging && !isOverlay && "opacity-40",
        isOverlay && "shadow-lg opacity-90",
        entity.isReadOnly && "cursor-default"
      )}
      onClick={(e) => { e.stopPropagation(); onClick?.(); }}
    >
      <div className="flex-1 min-w-0">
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
    </div>
  );
}
