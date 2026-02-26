import { useState, useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format, isSameDay, isToday, getHours, getMinutes, differenceInMinutes } from "date-fns";
import { cn } from "@/lib/utils";
import { DndContext, DragEndEvent, DragStartEvent, DragOverlay, PointerSensor, useSensor, useSensors, pointerWithin } from "@dnd-kit/core";
import { DraggableEventCard } from "./DraggableEventCard";
import { DroppableSlot } from "./DroppableSlot";
import type { TemporalEntity } from "@/types/calendar";
import { toast } from "sonner";

interface DayViewProps {
  currentDate: Date;
  entities: TemporalEntity[];
  onSlotClick: (date: Date, hour?: number) => void;
  onEventClick: (entity: TemporalEntity) => void;
  onEventUpdate?: (entity: TemporalEntity, changes: { startAt?: Date; endAt?: Date }) => Promise<boolean>;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 48;

function getEventPosition(entity: TemporalEntity) {
  const top = getHours(entity.startAt) * HOUR_HEIGHT + getMinutes(entity.startAt) / 60 * HOUR_HEIGHT;
  let height = HOUR_HEIGHT;
  if (entity.endAt) height = differenceInMinutes(entity.endAt, entity.startAt) / 60 * HOUR_HEIGHT;
  return { top, height: Math.max(height, 24) };
}

function getCurrentTimePosition(now: Date): number {
  return getHours(now) * HOUR_HEIGHT + getMinutes(now) / 60 * HOUR_HEIGHT;
}

function groupOverlappingEvents(events: TemporalEntity[]): TemporalEntity[][] {
  if (events.length === 0) return [];
  const sorted = [...events].sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const groups: TemporalEntity[][] = [];
  for (const event of sorted) {
    const eventEnd = event.endAt || new Date(event.startAt.getTime() + 60 * 60 * 1000);
    let added = false;
    for (const group of groups) {
      if (group.some(e => { const eEnd = e.endAt || new Date(e.startAt.getTime() + 60 * 60 * 1000); return event.startAt < eEnd && eventEnd > e.startAt; })) {
        group.push(event); added = true; break;
      }
    }
    if (!added) groups.push([event]);
  }
  return groups;
}

export function DayView({ currentDate, entities, onSlotClick, onEventClick, onEventUpdate }: DayViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeEntity, setActiveEntity] = useState<TemporalEntity | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const isTodayView = isToday(currentDate);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const viewport = scrollRef.current?.querySelector('[data-radix-scroll-area-viewport]');
    if (viewport) viewport.scrollTop = 6 * HOUR_HEIGHT;
  }, [currentDate]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const allDayEvents = entities.filter(e => e.allDay && isSameDay(e.startAt, currentDate));
  const timedEvents = entities.filter(e => !e.allDay && isSameDay(e.startAt, currentDate));
  const eventGroups = groupOverlappingEvents(timedEvents);

  const handleDragStart = (event: DragStartEvent) => setActiveEntity(event.active.data.current?.entity as TemporalEntity || null);

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveEntity(null);
    const { active, over } = event;
    if (!over || !onEventUpdate) return;
    const entity = active.data.current?.entity as TemporalEntity;
    const dropData = over.data.current as { date: Date; hour?: number };
    if (!entity || !dropData?.date) return;
    let newStart = new Date(dropData.date);
    const hour = dropData.hour ?? getHours(entity.startAt);
    newStart.setHours(entity.allDay ? 0 : hour, 0, 0, 0);
    let newEnd: Date | undefined;
    if (entity.endAt) newEnd = new Date(newStart.getTime() + (entity.endAt.getTime() - entity.startAt.getTime()));
    if (newStart.getTime() === entity.startAt.getTime()) return;
    const success = await onEventUpdate(entity, { startAt: newStart, endAt: newEnd });
    if (success) toast.success("Event updated"); else toast.error("Failed to update event");
  };

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd} collisionDetection={pointerWithin}>
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex border-b shrink-0">
          <div className="w-16 shrink-0 flex items-center justify-center">
            <span className="text-[10px] text-muted-foreground uppercase">
              {new Date().toLocaleTimeString("en-US", { timeZoneName: "short" }).split(" ").pop() ?? "UTC"}
            </span>
          </div>
          <div className="flex-1 text-center py-2">
            <div className="flex items-center justify-center gap-1.5">
              <span className="text-sm text-muted-foreground">{format(currentDate, "EEEE")}</span>
              <span className={cn("text-sm font-semibold", isTodayView && "bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center")}>
                {format(currentDate, "d")}
              </span>
            </div>
          </div>
        </div>
        <div className="flex border-b shrink-0 min-h-[24px]">
          <div className="w-16 shrink-0 border-r text-[10px] text-muted-foreground flex items-center justify-end pr-2">All day</div>
          <DroppableSlot id={`allday-${currentDate.toISOString()}`} date={currentDate} className="flex-1 p-1 space-y-1">
            {allDayEvents.map(event => <DraggableEventCard key={event.id} entity={event} compact onClick={() => onEventClick(event)} />)}
          </DroppableSlot>
        </div>
        <ScrollArea ref={scrollRef} className="flex-1">
          <div className="flex">
            <div className="w-16 shrink-0 relative">
              {HOURS.map(hour => (
                <div key={hour} className="h-12 border-r pr-2 text-right relative">
                  {hour < 23 && <span className="text-xs text-muted-foreground absolute right-2 bottom-0 translate-y-1/2">{format(new Date().setHours(hour + 1, 0), "h a")}</span>}
                </div>
              ))}
              {isTodayView && (
                <div className="absolute left-0 right-0 z-20 pointer-events-none" style={{ top: `${getCurrentTimePosition(currentTime)}px` }}>
                  <div className="absolute right-1 -translate-y-1/2 bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-medium whitespace-nowrap">
                    {format(currentTime, "h:mm a")}
                  </div>
                </div>
              )}
            </div>
            <div className="flex-1 relative">
              {HOURS.map(hour => (
                <DroppableSlot key={hour} id={`slot-${currentDate.toISOString()}-${hour}`} date={currentDate} hour={hour} className="h-12 border-b hover:bg-muted/50 cursor-pointer transition-colors" onClick={() => onSlotClick(currentDate, hour)} />
              ))}
              <div className="absolute inset-0 pointer-events-none">
                {eventGroups.map(group => group.map((event, index) => {
                  const { top, height } = getEventPosition(event);
                  const width = 100 / group.length;
                  return (
                    <div key={event.id} className="absolute pointer-events-auto px-0.5" style={{ top: `${top}px`, height: `${height}px`, left: `${index * width}%`, width: `${width}%` }}>
                      <DraggableEventCard entity={event} onClick={() => onEventClick(event)} positioned />
                    </div>
                  );
                }))}
              </div>
              {isTodayView && (
                <div className="absolute left-0 right-0 z-10 pointer-events-none -translate-y-1/2" style={{ top: `${getCurrentTimePosition(currentTime)}px` }}>
                  <div className="flex items-center"><div className="w-0.5 h-3 bg-red-500 -ml-px" /><div className="h-0.5 bg-red-500 flex-1" /></div>
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      </div>
      <DragOverlay dropAnimation={null}>
        {activeEntity ? <DraggableEventCard entity={activeEntity} isOverlay compact={activeEntity.allDay} positioned={!activeEntity.allDay} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
