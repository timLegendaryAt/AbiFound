import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TemporalEntity, TemporalEntityAdapter, DateRange } from "@/types/calendar";

export const remindersAdapter: TemporalEntityAdapter = {
  sourceType: "RELATIONSHIP_REMINDER",
  enabled: true,
  displayName: "Reminders",
  color: "hsl(25 95% 53%)",
  icon: Bell,

  fetch: async (dateRange: DateRange, _companyId: string): Promise<TemporalEntity[]> => {
    // AbiFound stores reminders as workload_tasks with reminder_at set
    const { data, error } = await supabase
      .from("workload_tasks")
      .select(`
        id,
        title,
        reminder_at,
        completed,
        priority_level,
        project_id,
        workload_projects!workload_tasks_project_id_fkey(name)
      `)
      .not("reminder_at", "is", null)
      .gte("reminder_at", dateRange.start.toISOString())
      .lte("reminder_at", dateRange.end.toISOString())
      .order("reminder_at", { ascending: true });

    if (error) {
      console.error("Error fetching reminders:", error);
      return [];
    }

    return (data || []).map((task: any) => ({
      id: `reminder-${task.id}`,
      sourceType: "RELATIONSHIP_REMINDER" as const,
      title: `🔔 ${task.title}`,
      startAt: new Date(task.reminder_at),
      endAt: undefined,
      allDay: false,
      timezone: "UTC",
      status: task.completed ? "completed" : "pending",
      url: "/workload",
      metadata: {
        color: "hsl(25 95% 53%)",
        relatedCompanyName: task.workload_projects?.name || undefined,
      },
      isReadOnly: false,
    }));
  },

  update: async (id: string, changes: { startAt?: Date; endAt?: Date }) => {
    if (!changes.startAt) return;
    const realId = id.replace("reminder-", "");

    const { error } = await supabase
      .from("workload_tasks")
      .update({ reminder_at: changes.startAt.toISOString() })
      .eq("id", realId);

    if (error) throw error;
  },
};
