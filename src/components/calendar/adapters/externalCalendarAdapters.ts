import { CalendarDays } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TemporalEntityAdapter, DateRange, TemporalEntity } from "@/types/calendar";

// Google Calendar adapter - fetches events from connected Google account
export const googleCalendarAdapter: TemporalEntityAdapter = {
  sourceType: "EXTERNAL_GOOGLE",
  enabled: true,
  displayName: "Google Calendar",
  color: "hsl(217 91% 60%)",
  icon: CalendarDays,

  fetch: async (dateRange: DateRange, companyId: string): Promise<TemporalEntity[]> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.log("No session, skipping Google Calendar fetch");
        return [];
      }

      const response = await supabase.functions.invoke("google-calendar-sync", {
        body: {
          companyId,
          userId: session.user.id,
          startDate: dateRange.start.toISOString(),
          endDate: dateRange.end.toISOString(),
        },
      });

      if (response.error) {
        console.error("Error fetching Google Calendar events:", response.error);
        return [];
      }

      const data = response.data;
      if (!data?.connected || !data?.events) {
        return [];
      }

      return data.events.map((event: any) => ({
        id: event.id,
        sourceId: event.sourceId,
        sourceType: "EXTERNAL_GOOGLE" as const,
        title: event.title,
        startAt: new Date(event.startAt),
        endAt: event.endAt ? new Date(event.endAt) : undefined,
        allDay: event.allDay || false,
        isReadOnly: false,
        metadata: { ...event.metadata, color: undefined },
      }));
    } catch (error) {
      console.error("Error in Google Calendar adapter:", error);
      return [];
    }
  },

  update: async (id: string, changes: { startAt?: Date; endAt?: Date }) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error("Not authenticated");

    const { data: profile } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("user_id", session.user.id)
      .single();

    if (!profile?.company_id) throw new Error("No company found");

    const googleEventId = id.startsWith("google_") ? id.substring(7) : id;

    const response = await supabase.functions.invoke("google-calendar-events", {
      method: "PATCH",
      body: {
        companyId: profile.company_id,
        userId: session.user.id,
        eventId: googleEventId,
        changes: {
          startAt: changes.startAt?.toISOString(),
          endAt: changes.endAt?.toISOString(),
        },
      },
    });

    if (response.error) throw response.error;
  },

  delete: async (id: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error("Not authenticated");

    const { data: profile } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("user_id", session.user.id)
      .single();

    if (!profile?.company_id) throw new Error("No company found");

    const googleEventId = id.startsWith("google_") ? id.substring(7) : id;

    const response = await supabase.functions.invoke("google-calendar-events", {
      method: "DELETE",
      body: {
        companyId: profile.company_id,
        userId: session.user.id,
        eventId: googleEventId,
      },
    });

    if (response.error) throw response.error;
  },
};
