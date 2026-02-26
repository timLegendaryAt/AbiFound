import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { CreateCalendarEventInput } from "@/types/calendar";

interface GoogleEventChanges {
  title?: string;
  description?: string;
  location?: string;
  startAt?: Date;
  endAt?: Date;
  allDay?: boolean;
}

export function useGoogleCalendarEvents() {
  const { company } = useAuth();
  const queryClient = useQueryClient();
  const companyId = company?.id;

  const createMutation = useMutation({
    mutationFn: async (event: CreateCalendarEventInput) => {
      if (!companyId) throw new Error("No company");

      const response = await supabase.functions.invoke("google-calendar-events", {
        method: "POST",
        body: {
          companyId,
          event: {
            title: event.title,
            description: event.description,
            location: event.location,
            startAt: event.start_at.toISOString(),
            endAt: event.end_at?.toISOString() || event.start_at.toISOString(),
            allDay: event.all_day,
            attendees: event.participants,
          },
        },
      });

      if (response.error) throw response.error;
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["temporal-entities"] });
      toast.success("Event created in Google Calendar");
    },
    onError: (error) => {
      console.error("Error creating Google Calendar event:", error);
      toast.error("Failed to create Google Calendar event");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ eventId, changes }: { eventId: string; changes: GoogleEventChanges }) => {
      if (!companyId) throw new Error("No company");

      const googleEventId = eventId.startsWith("google_") ? eventId.substring(7) : eventId;

      const response = await supabase.functions.invoke("google-calendar-events", {
        method: "PATCH",
        body: {
          companyId,
          eventId: googleEventId,
          changes: {
            title: changes.title,
            description: changes.description,
            location: changes.location,
            startAt: changes.startAt?.toISOString(),
            endAt: changes.endAt?.toISOString(),
            allDay: changes.allDay,
          },
        },
      });

      if (response.error) throw response.error;
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["temporal-entities"] });
      toast.success("Event updated in Google Calendar");
    },
    onError: (error) => {
      console.error("Error updating Google Calendar event:", error);
      toast.error("Failed to update Google Calendar event");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (eventId: string) => {
      if (!companyId) throw new Error("No company");

      const googleEventId = eventId.startsWith("google_") ? eventId.substring(7) : eventId;

      const response = await supabase.functions.invoke("google-calendar-events", {
        method: "DELETE",
        body: { companyId, eventId: googleEventId },
      });

      if (response.error) throw response.error;
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["temporal-entities"] });
      toast.success("Event deleted from Google Calendar");
    },
    onError: (error) => {
      console.error("Error deleting Google Calendar event:", error);
      toast.error("Failed to delete Google Calendar event");
    },
  });

  return {
    createGoogleEvent: createMutation.mutate,
    createGoogleEventAsync: createMutation.mutateAsync,
    updateGoogleEvent: updateMutation.mutate,
    updateGoogleEventAsync: updateMutation.mutateAsync,
    deleteGoogleEvent: deleteMutation.mutate,
    isCreatingGoogle: createMutation.isPending,
    isUpdatingGoogle: updateMutation.isPending,
    isDeletingGoogle: deleteMutation.isPending,
  };
}
