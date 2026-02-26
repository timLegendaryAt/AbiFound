import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const now = new Date().toISOString();
    const notifications: any[] = [];
    const reminderTaskIds: string[] = [];
    const dueTaskIds: string[] = [];

    // ==========================================
    // 1. Process REMINDER notifications (existing)
    // ==========================================
    const { data: reminderTasks, error: reminderError } = await supabase
      .from('workload_tasks')
      .select(`
        id,
        title,
        reminder_at,
        project_id,
        workload_projects!inner (
          name,
          area_id,
          workload_areas!inner (
            company_id
          )
        )
      `)
      .eq('reminder_sent', false)
      .not('reminder_at', 'is', null)
      .lte('reminder_at', now);

    if (reminderError) {
      console.error('Error fetching reminder tasks:', reminderError);
      throw reminderError;
    }

    console.log(`Found ${reminderTasks?.length || 0} tasks with due reminders`);

    for (const task of reminderTasks || []) {
      const project = task.workload_projects as any;
      const area = project?.workload_areas as any;
      const companyId = area?.company_id;

      if (!companyId) {
        console.warn(`Task ${task.id} has no associated company`);
        continue;
      }

      const { data: companyUsers, error: usersError } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('company_id', companyId);

      if (usersError) {
        console.error(`Error fetching users for company ${companyId}:`, usersError);
        continue;
      }

      for (const user of companyUsers || []) {
        notifications.push({
          user_id: user.user_id,
          title: 'Task Reminder',
          content: `Reminder: "${task.title}" in project "${project.name}"`,
          type: 'reminder',
          reference_type: 'workload_task',
          reference_id: task.id,
        });
      }

      reminderTaskIds.push(task.id);
    }

    // ==========================================
    // 2. Process DUE DATE notifications (new)
    // ==========================================
    const tomorrow = new Date();
    tomorrow.setHours(tomorrow.getHours() + 24);

    const { data: dueTasks, error: dueError } = await supabase
      .from('workload_tasks')
      .select(`
        id,
        title,
        due_date,
        project_id,
        workload_projects!inner (
          name,
          area_id,
          workload_areas!inner (
            company_id
          )
        )
      `)
      .eq('due_notification_sent', false)
      .eq('completed', false)
      .not('due_date', 'is', null)
      .lte('due_date', tomorrow.toISOString())
      .gte('due_date', now);

    if (dueError) {
      console.error('Error fetching due tasks:', dueError);
      throw dueError;
    }

    console.log(`Found ${dueTasks?.length || 0} tasks approaching due date`);

    for (const task of dueTasks || []) {
      const project = task.workload_projects as any;
      const area = project?.workload_areas as any;
      const companyId = area?.company_id;

      if (!companyId) {
        console.warn(`Task ${task.id} has no associated company for due date notification`);
        continue;
      }

      const { data: companyUsers, error: usersError } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('company_id', companyId);

      if (usersError) {
        console.error(`Error fetching users for company ${companyId}:`, usersError);
        continue;
      }

      const dueDate = new Date(task.due_date);
      const formattedDue = dueDate.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });

      for (const user of companyUsers || []) {
        notifications.push({
          user_id: user.user_id,
          title: 'Task Due Soon',
          content: `"${task.title}" is due ${formattedDue} in project "${project.name}"`,
          type: 'due_date',
          reference_type: 'workload_task',
          reference_id: task.id,
        });
      }

      dueTaskIds.push(task.id);
    }

    // ==========================================
    // Insert all notifications
    // ==========================================
    if (notifications.length > 0) {
      const { error: notifyError } = await supabase
        .from('notifications')
        .insert(notifications);

      if (notifyError) {
        console.error('Error inserting notifications:', notifyError);
        throw notifyError;
      }

      console.log(`Created ${notifications.length} notifications`);
    }

    // ==========================================
    // Mark reminders as sent
    // ==========================================
    if (reminderTaskIds.length > 0) {
      const { error: updateError } = await supabase
        .from('workload_tasks')
        .update({ reminder_sent: true })
        .in('id', reminderTaskIds);

      if (updateError) {
        console.error('Error updating reminder tasks:', updateError);
        throw updateError;
      }

      console.log(`Marked ${reminderTaskIds.length} reminders as sent`);
    }

    // ==========================================
    // Mark due date notifications as sent
    // ==========================================
    if (dueTaskIds.length > 0) {
      const { error: updateError } = await supabase
        .from('workload_tasks')
        .update({ due_notification_sent: true })
        .in('id', dueTaskIds);

      if (updateError) {
        console.error('Error updating due date tasks:', updateError);
        throw updateError;
      }

      console.log(`Marked ${dueTaskIds.length} due date notifications as sent`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        reminders_processed: reminderTaskIds.length,
        due_dates_processed: dueTaskIds.length,
        notifications_created: notifications.length,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error processing notifications:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
