import { CalendarDays } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TemporalEntity, TemporalEntityAdapter, DateRange, ConferencingInfo } from "@/types/calendar";

export const internalEventsAdapter: TemporalEntityAdapter = {
  sourceType: "INTERNAL_EVENT",
  enabled: true,
  displayName: "Calendar Events",
  color: "hsl(142 71% 45%)",
  icon: CalendarDays,

  fetch: async (dateRange: DateRange, companyId: string): Promise<TemporalEntity[]> => {
    const { data, error } = await supabase
      .from("calendar_events")
      .select("*")
      .eq("company_id", companyId)
      .gte("start_at", dateRange.start.toISOString())
      .lte("start_at", dateRange.end.toISOString())
      .order("start_at", { ascending: true });

    if (error) {
      console.error("Error fetching calendar events:", error);
      return [];
    }

    return (data || []).map(event => ({
      id: event.id,
      sourceType: "INTERNAL_EVENT" as const,
      title: event.title,
      startAt: new Date(event.start_at),
      endAt: event.end_at ? new Date(event.end_at) : undefined,
      allDay: (event as any).all_day || false,
      timezone: (event as any).timezone || "UTC",
      status: undefined,
      url: undefined,
      metadata: {
        description: (event as any).description || undefined,
        location: event.location || undefined,
        notes: event.notes || undefined,
        duration_minutes: (event as any).duration_minutes || undefined,
        conferencing: (event as any).conferencing as unknown as ConferencingInfo | undefined,
      },
      isReadOnly: false,
    }));
  },

  update: async (id: string, changes: { startAt?: Date; endAt?: Date }) => {
    const updateData: Record<string, string> = {};
    if (changes.startAt) updateData.start_at = changes.startAt.toISOString();
    if (changes.endAt) updateData.end_at = changes.endAt.toISOString();

    const { error } = await supabase
      .from("calendar_events")
      .update(updateData)
      .eq("id", id);

    if (error) throw error;
  },

  delete: async (id: string) => {
    const { error } = await supabase
      .from("calendar_events")
      .delete()
      .eq("id", id);

    if (error) throw error;
  },
};
