import { ScrollArea } from "@/components/ui/scroll-area";
import { format, startOfWeek, addDays, isToday, isSameDay } from "date-fns";
import { cn } from "@/lib/utils";
import { EventCard } from "./EventCard";
import type { TemporalEntity } from "@/types/calendar";

interface AgendaViewProps {
  currentDate: Date;
  entities: TemporalEntity[];
  onEventClick: (entity: TemporalEntity) => void;
}

export function AgendaView({ currentDate, entities, onEventClick }: AgendaViewProps) {
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const getDayEvents = (day: Date) =>
    entities.filter(e => isSameDay(e.startAt, day)).sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

  return (
    <ScrollArea className="flex-1 p-6">
      <div className="space-y-4">
        {weekDays.map(day => {
          const dayEvents = getDayEvents(day);
          return (
            <div key={day.toISOString()} className={cn("border rounded-lg overflow-hidden", isToday(day) && "border-primary")}>
              <div className="px-4 py-3 border-b bg-muted/30">
                <div className="flex items-center gap-3">
                  <div className={cn("text-2xl font-bold", isToday(day) && "text-primary")}>{format(day, "d")}</div>
                  <div>
                    <div className="text-sm font-medium">{format(day, "EEEE")}</div>
                    <div className="text-xs text-muted-foreground">{format(day, "MMMM yyyy")}</div>
                  </div>
                  {isToday(day) && <span className="ml-auto text-xs font-medium text-primary">Today</span>}
                </div>
              </div>
              <div className="p-4">
                {dayEvents.length === 0 ? (
                  <p className="text-sm text-muted-foreground italic">No events scheduled</p>
                ) : (
                  <div className="space-y-2">
                    {dayEvents.map(event => <EventCard key={event.id} entity={event} onClick={() => onEventClick(event)} />)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
}
