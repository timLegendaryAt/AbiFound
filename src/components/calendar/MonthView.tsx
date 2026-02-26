import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, isSameMonth, isToday, isSameDay, getHours } from "date-fns";
import { cn } from "@/lib/utils";
import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { DraggableEventCard } from "./DraggableEventCard";
import { DroppableSlot } from "./DroppableSlot";
import type { TemporalEntity } from "@/types/calendar";
import { toast } from "sonner";

interface MonthViewProps {
  currentDate: Date;
  entities: TemporalEntity[];
  onSlotClick: (date: Date, hour?: number) => void;
  onEventClick: (entity: TemporalEntity) => void;
  onEventUpdate?: (entity: TemporalEntity, changes: { startAt?: Date; endAt?: Date }) => Promise<boolean>;
}

export function MonthView({ currentDate, entities, onSlotClick, onEventClick, onEventUpdate }: MonthViewProps) {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const days: Date[] = [];
  let day = calendarStart;
  while (day <= calendarEnd) { days.push(day); day = addDays(day, 1); }

  const weeks: Date[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  const getDayEvents = (d: Date) => entities.filter(e => isSameDay(e.startAt, d));

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || !onEventUpdate) return;
    const entity = active.data.current?.entity as TemporalEntity;
    const dropData = over.data.current as { date: Date; hour?: number };
    if (!entity || !dropData?.date) return;
    const newStart = new Date(dropData.date);
    if (entity.allDay) { newStart.setHours(0, 0, 0, 0); } else { newStart.setHours(getHours(entity.startAt), entity.startAt.getMinutes(), 0, 0); }
    let newEnd: Date | undefined;
    if (entity.endAt) newEnd = new Date(newStart.getTime() + (entity.endAt.getTime() - entity.startAt.getTime()));
    const success = await onEventUpdate(entity, { startAt: newStart, endAt: newEnd });
    if (success) toast.success("Event updated"); else toast.error("Failed to update event");
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex-1 flex flex-col p-4">
        <div className="grid grid-cols-7 mb-2">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(l => (
            <div key={l} className="text-center text-xs font-medium text-muted-foreground uppercase py-2">{l}</div>
          ))}
        </div>
        <div className="flex-1 grid grid-rows-6 gap-px bg-border rounded-lg overflow-hidden">
          {weeks.map((week, wi) => (
            <div key={wi} className="grid grid-cols-7 gap-px">
              {week.map(dayDate => {
                const dayEvents = getDayEvents(dayDate);
                const displayEvents = dayEvents.slice(0, 3);
                const moreCount = dayEvents.length - 3;
                return (
                  <DroppableSlot
                    key={dayDate.toISOString()}
                    id={`month-day-${dayDate.toISOString()}`}
                    date={dayDate}
                    className={cn("bg-background p-2 min-h-[100px] hover:bg-muted/50 cursor-pointer transition-colors overflow-hidden", !isSameMonth(dayDate, currentDate) && "bg-muted/30 text-muted-foreground")}
                    onClick={() => onSlotClick(dayDate, 9)}
                  >
                    <div className={cn("text-sm font-medium w-7 h-7 flex items-center justify-center rounded-full", isToday(dayDate) && "bg-red-500 text-white")}>
                      {format(dayDate, "d")}
                    </div>
                    <div className="mt-1 space-y-1">
                      {displayEvents.map(event => <DraggableEventCard key={event.id} entity={event} compact onClick={() => onEventClick(event)} />)}
                      {moreCount > 0 && <div className="text-xs text-muted-foreground pl-1">+{moreCount} more</div>}
                    </div>
                  </DroppableSlot>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </DndContext>
  );
}
