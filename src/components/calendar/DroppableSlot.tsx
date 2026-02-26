import { useDroppable, useDndContext } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface DroppableSlotProps {
  id: string;
  date: Date;
  hour?: number;
  children?: ReactNode;
  className?: string;
  onClick?: () => void;
}

export function DroppableSlot({ id, date, hour, children, className, onClick }: DroppableSlotProps) {
  const { isOver, setNodeRef } = useDroppable({ id, data: { date, hour } });
  const { active } = useDndContext();
  const dragColor = active?.data?.current?.entity?.metadata?.color;

  return (
    <div
      ref={setNodeRef}
      className={cn(className)}
      style={isOver ? {
        backgroundColor: dragColor ? `color-mix(in srgb, ${dragColor} 15%, transparent)` : undefined,
        boxShadow: dragColor ? `inset 0 0 0 2px color-mix(in srgb, ${dragColor} 30%, transparent)` : undefined,
      } : undefined}
      onClick={onClick}
    >
      {children}
    </div>
  );
}
