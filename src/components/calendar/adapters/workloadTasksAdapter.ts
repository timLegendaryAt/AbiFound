import { CheckSquare } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TemporalEntity, TemporalEntityAdapter, DateRange } from "@/types/calendar";

export const workloadTasksAdapter: TemporalEntityAdapter = {
  sourceType: "WORKLOAD_TASK",
  enabled: true,
  displayName: "Workload Tasks",
  color: "hsl(45 93% 47%)",
  icon: CheckSquare,

  fetch: async (dateRange: DateRange, _companyId: string): Promise<TemporalEntity[]> => {
    // AbiFound tasks are scoped by project_id -> workload_projects -> company_id via RLS
    const { data, error } = await supabase
      .from("workload_tasks")
      .select(`
        id,
        title,
        due_date,
        completed,
        priority_level,
        assigned_to,
        project_id,
        workload_projects!workload_tasks_project_id_fkey(name)
      `)
      .not("due_date", "is", null)
      .gte("due_date", dateRange.start.toISOString())
      .lte("due_date", dateRange.end.toISOString())
      .order("due_date", { ascending: true });

    if (error) {
      console.error("Error fetching workload tasks:", error);
      return [];
    }

    return (data || []).map((task: any) => {
      const dueDate = new Date(task.due_date);
      // If due_date has no time component (midnight), default to 9 AM display
      const isAllDay = dueDate.getHours() === 0 && dueDate.getMinutes() === 0;
      if (isAllDay) dueDate.setHours(9, 0, 0, 0);

      return {
        id: task.id,
        sourceType: "WORKLOAD_TASK" as const,
        title: task.title,
        startAt: dueDate,
        endAt: undefined,
        allDay: false,
        timezone: "UTC",
        status: task.completed ? "completed" : "pending",
        url: "/workload",
        metadata: {
          priority: task.priority_level || undefined,
          relatedCompanyName: task.workload_projects?.name || undefined,
        },
        isReadOnly: false,
      };
    });
  },

  update: async (id: string, changes: { startAt?: Date; endAt?: Date }) => {
    if (!changes.startAt) return;

    const { error } = await supabase
      .from("workload_tasks")
      .update({ due_date: changes.startAt.toISOString() })
      .eq("id", id);

    if (error) throw error;
  },
};
