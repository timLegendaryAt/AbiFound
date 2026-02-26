import { useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { format, addWeeks, subWeeks, addMonths, subMonths, addDays, subDays, startOfWeek, endOfWeek } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CalendarView } from "./CalendarGrid";

interface CalendarHeaderProps {
  currentView: CalendarView;
  onViewChange: (view: CalendarView) => void;
  currentDate: Date;
  onDateChange: (date: Date) => void;
  onNewEvent: () => void;
}

export function CalendarHeader({ currentView, onViewChange, currentDate, onDateChange, onNewEvent }: CalendarHeaderProps) {
  const handlePrevious = useCallback(() => {
    if (currentView === "day") onDateChange(subDays(currentDate, 1));
    else if (currentView === "week" || currentView === "agenda") onDateChange(subWeeks(currentDate, 1));
    else onDateChange(subMonths(currentDate, 1));
  }, [currentView, currentDate, onDateChange]);

  const handleNext = useCallback(() => {
    if (currentView === "day") onDateChange(addDays(currentDate, 1));
    else if (currentView === "week" || currentView === "agenda") onDateChange(addWeeks(currentDate, 1));
    else onDateChange(addMonths(currentDate, 1));
  }, [currentView, currentDate, onDateChange]);

  const handleToday = useCallback(() => onDateChange(new Date()), [onDateChange]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      switch (e.key) {
        case "n": e.preventDefault(); onNewEvent(); break;
        case "t": e.preventDefault(); handleToday(); break;
        case "ArrowLeft": e.preventDefault(); handlePrevious(); break;
        case "ArrowRight": e.preventDefault(); handleNext(); break;
        case "d": e.preventDefault(); onViewChange("day"); break;
        case "w": e.preventDefault(); onViewChange("week"); break;
        case "m": e.preventDefault(); onViewChange("month"); break;
        case "a": e.preventDefault(); onViewChange("agenda"); break;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handlePrevious, handleNext, handleToday, onNewEvent, onViewChange]);

  const getDateRangeLabel = () => {
    if (currentView === "day") return format(currentDate, "EEEE, MMMM d, yyyy");
    if (currentView === "month") return format(currentDate, "MMMM yyyy");
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
    if (weekStart.getMonth() === weekEnd.getMonth()) return `${format(weekStart, "MMM d")} - ${format(weekEnd, "d, yyyy")}`;
    return `${format(weekStart, "MMM d")} - ${format(weekEnd, "MMM d, yyyy")}`;
  };

  return (
    <div className="flex items-center justify-between px-6 py-4">
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={handleToday}>Today</Button>
        <div className="flex items-center">
          <Button variant="ghost" size="icon" onClick={handlePrevious}><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" onClick={handleNext}><ChevronRight className="h-4 w-4" /></Button>
        </div>
        <span className="text-lg font-medium min-w-[200px]">{getDateRangeLabel()}</span>
      </div>
      <Select value={currentView} onValueChange={(v) => onViewChange(v as CalendarView)}>
        <SelectTrigger className="w-[100px] h-9 rounded-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="day">Day</SelectItem>
          <SelectItem value="week">Week</SelectItem>
          <SelectItem value="month">Month</SelectItem>
          <SelectItem value="agenda">Agenda</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
