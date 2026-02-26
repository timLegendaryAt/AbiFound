import { DayView } from "./DayView";
import { WeekView } from "./WeekView";
import { MonthView } from "./MonthView";
import { AgendaView } from "./AgendaView";
import type { TemporalEntity } from "@/types/calendar";
import { Loader2 } from "lucide-react";

export type CalendarView = "day" | "week" | "month" | "agenda";

interface CalendarGridProps {
  view: CalendarView;
  currentDate: Date;
  entities: TemporalEntity[];
  isLoading: boolean;
  onSlotClick: (date: Date, hour?: number) => void;
  onEventClick: (entity: TemporalEntity) => void;
  onEventUpdate?: (entity: TemporalEntity, changes: { startAt?: Date; endAt?: Date }) => Promise<boolean>;
}

export function CalendarGrid({ view, currentDate, entities, isLoading, onSlotClick, onEventClick, onEventUpdate }: CalendarGridProps) {
  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  switch (view) {
    case "day":
      return <DayView currentDate={currentDate} entities={entities} onSlotClick={onSlotClick} onEventClick={onEventClick} onEventUpdate={onEventUpdate} />;
    case "week":
      return <WeekView currentDate={currentDate} entities={entities} onSlotClick={onSlotClick} onEventClick={onEventClick} onEventUpdate={onEventUpdate} />;
    case "month":
      return <MonthView currentDate={currentDate} entities={entities} onSlotClick={onSlotClick} onEventClick={onEventClick} onEventUpdate={onEventUpdate} />;
    case "agenda":
      return <AgendaView currentDate={currentDate} entities={entities} onEventClick={onEventClick} />;
    default:
      return <WeekView currentDate={currentDate} entities={entities} onSlotClick={onSlotClick} onEventClick={onEventClick} onEventUpdate={onEventUpdate} />;
  }
}
