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
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Find all waiting workflows whose resume_after has passed
    const { data: waitingRuns, error } = await supabase
      .from('workflow_runs')
      .select('*')
      .eq('status', 'waiting')
      .lte('resume_after', new Date().toISOString());

    if (error) {
      console.error('Error querying waiting workflows:', error);
      throw error;
    }

    if (!waitingRuns || waitingRuns.length === 0) {
      return new Response(JSON.stringify({ processed: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`Found ${waitingRuns.length} waiting workflow(s) past their resume_after`);

    let reminded = 0;
    let timedOut = 0;

    for (const run of waitingRuns) {
      const reminderCount = run.reminder_count || 0;
      const maxReminders = run.max_reminders || 2;
      const triggeredBy = run.triggered_by;
      const waitingFor = run.waiting_for || 'a response';

      if (reminderCount >= maxReminders) {
        // Timed out — mark as timed_out and notify user
        const steps = (run.steps || []).map((s: any, idx: number) => {
          if (idx === run.waiting_step_index) {
            return { ...s, status: 'failed', error: 'Timed out waiting for response', completed_at: new Date().toISOString() };
          }
          if (s.status === 'pending' || s.status === 'waiting_for_response') {
            return { ...s, status: 'failed', error: 'Workflow timed out', completed_at: new Date().toISOString() };
          }
          return s;
        });

        await supabase.from('workflow_runs').update({
          status: 'timed_out',
          steps,
          waiting_for: null,
          waiting_step_index: null,
          resume_after: null,
          completed_at: new Date().toISOString(),
        }).eq('id', run.id);

        // Send notification to the user who triggered it
        if (triggeredBy) {
          await supabase.from('notifications').insert({
            user_id: triggeredBy,
            title: 'Workflow timed out',
            content: `Your workflow "${run.trigger_summary || 'Unnamed'}" timed out waiting for ${waitingFor}. You can restart it or handle it manually.`,
            type: 'workflow_timeout',
            reference_type: 'workflow_run',
            reference_id: run.id,
          });
        }

        timedOut++;
        console.log(`Workflow ${run.id} timed out after ${reminderCount} reminders`);
      } else {
        // Send a reminder and push resume_after forward
        const reminderIntervalHours = 24; // Same interval as original wait
        const newResumeAfter = new Date();
        newResumeAfter.setHours(newResumeAfter.getHours() + reminderIntervalHours);

        await supabase.from('workflow_runs').update({
          reminder_count: reminderCount + 1,
          resume_after: newResumeAfter.toISOString(),
        }).eq('id', run.id);

        // Send reminder notification
        if (triggeredBy) {
          await supabase.from('notifications').insert({
            user_id: triggeredBy,
            title: 'Workflow reminder',
            content: `Still waiting for ${waitingFor} regarding "${run.trigger_summary || 'your request'}". Reminder ${reminderCount + 1} of ${maxReminders}.`,
            type: 'workflow_reminder',
            reference_type: 'workflow_run',
            reference_id: run.id,
          });
        }

        // Also send a notification reminder for internal workflow messages
        // Check if this workflow has an associated approval_request (internal recipient)
        const { data: linkedApproval } = await supabase
          .from('approval_requests')
          .select('assigned_to')
          .eq('source_reference_id', run.id)
          .in('source', ['workflow', 'workflow_message'])
          .eq('status', 'pending')
          .limit(1)
          .maybeSingle();

        if (linkedApproval?.assigned_to) {
          await supabase.from('notifications').insert({
            user_id: linkedApproval.assigned_to,
            title: 'Workflow reminder',
            content: `Still waiting for ${waitingFor} regarding "${run.trigger_summary || 'a request'}". Reminder ${reminderCount + 1} of ${maxReminders}.`,
            type: 'workflow_reminder',
            reference_type: 'workflow_run',
            reference_id: run.id,
          });
          console.log(`Sent internal notification reminder to ${linkedApproval.assigned_to} for workflow ${run.id}`);
        }

        reminded++;
        console.log(`Sent reminder ${reminderCount + 1}/${maxReminders} for workflow ${run.id}`);
      }
    }

    return new Response(JSON.stringify({
      processed: waitingRuns.length,
      reminded,
      timed_out: timedOut,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('Process workflow reminders error:', e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
