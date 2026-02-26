import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

/** Fuzzy match a name against a list of candidates, returning the best match */
function fuzzyMatch(query: string, candidates: { id: string; name: string }[]): { id: string; name: string } | null {
  if (!query || candidates.length === 0) return null;
  const q = query.toLowerCase().trim();

  // Exact match first
  const exact = candidates.find(c => c.name.toLowerCase() === q);
  if (exact) return exact;

  // Starts-with match
  const startsWith = candidates.find(c => c.name.toLowerCase().startsWith(q));
  if (startsWith) return startsWith;

  // Contains match
  const contains = candidates.find(c => c.name.toLowerCase().includes(q));
  if (contains) return contains;

  // Word-level match (all query words appear in candidate)
  const queryWords = q.split(/\s+/);
  const wordMatch = candidates.find(c => {
    const name = c.name.toLowerCase();
    return queryWords.every(w => name.includes(w));
  });
  if (wordMatch) return wordMatch;

  return null;
}

/** Resolve a project by name within a company */
async function resolveProject(supabase: any, projectName: string, companyId: string): Promise<{ id: string; name: string } | null> {
  const { data: projects } = await supabase
    .from('workload_projects')
    .select('id, name, area_id')
    .in('area_id', supabase.from('workload_areas').select('id').eq('company_id', companyId));

  // Fallback: fetch areas then projects
  const { data: areas } = await supabase
    .from('workload_areas')
    .select('id')
    .eq('company_id', companyId);

  if (!areas?.length) return null;
  const areaIds = areas.map((a: any) => a.id);

  const { data: allProjects } = await supabase
    .from('workload_projects')
    .select('id, name')
    .in('area_id', areaIds);

  if (!allProjects?.length) return null;
  return fuzzyMatch(projectName, allProjects);
}

/** Resolve an assignee by name within a company */
async function resolveAssignee(supabase: any, assigneeName: string, companyId: string): Promise<{ user_id: string; full_name: string } | null> {
  const { data: profiles } = await supabase
    .from('profiles')
    .select('user_id, full_name')
    .eq('company_id', companyId);

  if (!profiles?.length) return null;
  const candidates = profiles.map((p: any) => ({ id: p.user_id, name: p.full_name || '' }));
  const match = fuzzyMatch(assigneeName, candidates);
  return match ? { user_id: match.id, full_name: match.name } : null;
}

/** Resolve a task by title within a project or company-wide */
async function resolveTask(supabase: any, taskTitle: string, companyId: string, projectId?: string): Promise<any | null> {
  const { data: areas } = await supabase
    .from('workload_areas')
    .select('id')
    .eq('company_id', companyId);

  if (!areas?.length) return null;
  const areaIds = areas.map((a: any) => a.id);

  let query = supabase
    .from('workload_tasks')
    .select('id, title, project_id, completed, priority_level, due_date, assigned_to, details, tags')
    .in('project_id', supabase.from('workload_projects').select('id').in('area_id', areaIds));

  if (projectId) {
    query = supabase
      .from('workload_tasks')
      .select('id, title, project_id, completed, priority_level, due_date, assigned_to, details, tags')
      .eq('project_id', projectId);
  } else {
    // Fetch all projects for this company
    const { data: projects } = await supabase
      .from('workload_projects')
      .select('id')
      .in('area_id', areaIds);
    if (!projects?.length) return null;
    const projectIds = projects.map((p: any) => p.id);
    query = supabase
      .from('workload_tasks')
      .select('id, title, project_id, completed, priority_level, due_date, assigned_to, details, tags')
      .in('project_id', projectIds);
  }

  const { data: tasks } = await query.eq('completed', false).limit(200);
  if (!tasks?.length) return null;

  const candidates = tasks.map((t: any) => ({ id: t.id, name: t.title }));
  const match = fuzzyMatch(taskTitle, candidates);
  if (!match) return null;
  return tasks.find((t: any) => t.id === match.id);
}

// ─── Action Handlers ───

async function handleListAreas(supabase: any, companyId: string) {
  const { data, error } = await supabase
    .from('workload_areas')
    .select('id, name, icon, color, sort_order')
    .eq('company_id', companyId)
    .order('sort_order');
  if (error) throw new Error(`Failed to list areas: ${error.message}`);
  return { areas: data || [] };
}

async function handleListProjects(supabase: any, companyId: string, inputs: any) {
  const { data: areas } = await supabase
    .from('workload_areas')
    .select('id, name')
    .eq('company_id', companyId);
  if (!areas?.length) return { projects: [] };

  let areaIds = areas.map((a: any) => a.id);

  // Filter by area name if provided
  if (inputs.area_name) {
    const match = fuzzyMatch(inputs.area_name, areas);
    if (match) areaIds = [match.id];
  }

  const { data, error } = await supabase
    .from('workload_projects')
    .select('id, name, area_id, status, description')
    .in('area_id', areaIds)
    .order('priority');
  if (error) throw new Error(`Failed to list projects: ${error.message}`);
  return { projects: data || [] };
}

async function handleListTasks(supabase: any, companyId: string, inputs: any) {
  const { data: areas } = await supabase
    .from('workload_areas')
    .select('id')
    .eq('company_id', companyId);
  if (!areas?.length) return { tasks: [] };

  const { data: projects } = await supabase
    .from('workload_projects')
    .select('id, name')
    .in('area_id', areas.map((a: any) => a.id));
  if (!projects?.length) return { tasks: [] };

  let projectIds = projects.map((p: any) => p.id);

  // Filter by project name
  if (inputs.project_name) {
    const match = fuzzyMatch(inputs.project_name, projects);
    if (match) projectIds = [match.id];
  }

  let query = supabase
    .from('workload_tasks')
    .select('id, title, completed, priority_level, due_date, assigned_to, details, tags, project_id, group_id')
    .in('project_id', projectIds);

  // Filter by completion status
  if (inputs.completed !== undefined) {
    query = query.eq('completed', inputs.completed);
  }

  // Filter by assignee
  if (inputs.assignee_name) {
    const assignee = await resolveAssignee(supabase, inputs.assignee_name, companyId);
    if (assignee) {
      query = query.eq('assigned_to', assignee.user_id);
    }
  }

  // Filter by priority
  if (inputs.priority) {
    query = query.eq('priority_level', inputs.priority);
  }

  const { data: tasks, error } = await query.order('created_at', { ascending: false }).limit(50);
  if (error) throw new Error(`Failed to list tasks: ${error.message}`);

  // Enrich with project names
  const projectMap = Object.fromEntries(projects.map((p: any) => [p.id, p.name]));
  const enriched = (tasks || []).map((t: any) => ({
    ...t,
    project_name: projectMap[t.project_id] || 'Unknown',
  }));

  return { tasks: enriched };
}

async function handleCreateTask(supabase: any, companyId: string, userId: string, inputs: any) {
  if (!inputs.title) throw new Error('title is required');

  // Resolve project
  let projectId = inputs.project_id;
  let projectName = inputs.project_name;
  if (!projectId && projectName) {
    const project = await resolveProject(supabase, projectName, companyId);
    if (!project) throw new Error(`Could not find project matching "${projectName}"`);
    projectId = project.id;
    projectName = project.name;
  }
  if (!projectId) {
    // Use first project in first area as default
    const { data: areas } = await supabase.from('workload_areas').select('id').eq('company_id', companyId).limit(1);
    if (areas?.length) {
      const { data: projects } = await supabase.from('workload_projects').select('id, name').eq('area_id', areas[0].id).limit(1);
      if (projects?.length) {
        projectId = projects[0].id;
        projectName = projects[0].name;
      }
    }
    if (!projectId) throw new Error('No project found to create task in');
  }

  // Resolve assignee
  let assignedTo = inputs.assigned_to || null;
  if (!assignedTo && inputs.assignee_name) {
    const assignee = await resolveAssignee(supabase, inputs.assignee_name, companyId);
    if (assignee) assignedTo = assignee.user_id;
  }

  // Parse priority
  const priorityLevel = inputs.priority || 'none';

  const insertData: any = {
    project_id: projectId,
    title: inputs.title,
    priority_level: priorityLevel,
    completed: false,
  };
  if (assignedTo) insertData.assigned_to = assignedTo;
  if (inputs.due_date) insertData.due_date = inputs.due_date;
  if (inputs.details) insertData.details = inputs.details;
  if (inputs.tags) insertData.tags = inputs.tags;

  const { data, error } = await supabase
    .from('workload_tasks')
    .insert(insertData)
    .select('id, title, project_id, priority_level, due_date, assigned_to')
    .single();

  if (error) throw new Error(`Failed to create task: ${error.message}`);
  return { task: { ...data, project_name: projectName }, result: `Task "${inputs.title}" created in project "${projectName}"` };
}

async function handleUpdateTask(supabase: any, companyId: string, inputs: any) {
  let taskId = inputs.task_id;
  if (!taskId && inputs.task_title) {
    const task = await resolveTask(supabase, inputs.task_title, companyId, inputs.project_id);
    if (!task) throw new Error(`Could not find task matching "${inputs.task_title}"`);
    taskId = task.id;
  }
  if (!taskId) throw new Error('task_id or task_title is required');

  const updates: any = {};
  if (inputs.completed !== undefined) updates.completed = inputs.completed;
  if (inputs.title) updates.title = inputs.title;
  if (inputs.priority) updates.priority_level = inputs.priority;
  if (inputs.due_date !== undefined) updates.due_date = inputs.due_date;
  if (inputs.details !== undefined) updates.details = inputs.details;
  if (inputs.tags) updates.tags = inputs.tags;

  if (inputs.assignee_name) {
    const assignee = await resolveAssignee(supabase, inputs.assignee_name, companyId);
    if (assignee) updates.assigned_to = assignee.user_id;
  }
  if (inputs.assigned_to) updates.assigned_to = inputs.assigned_to;

  if (Object.keys(updates).length === 0) throw new Error('No fields to update');

  const { data, error } = await supabase
    .from('workload_tasks')
    .update(updates)
    .eq('id', taskId)
    .select('id, title, completed, priority_level, due_date, assigned_to')
    .single();

  if (error) throw new Error(`Failed to update task: ${error.message}`);
  const action = updates.completed ? 'completed' : 'updated';
  return { task: data, result: `Task "${data.title}" ${action}` };
}

async function handleDeleteTask(supabase: any, companyId: string, inputs: any) {
  let taskId = inputs.task_id;
  if (!taskId && inputs.task_title) {
    const task = await resolveTask(supabase, inputs.task_title, companyId);
    if (!task) throw new Error(`Could not find task matching "${inputs.task_title}"`);
    taskId = task.id;
  }
  if (!taskId) throw new Error('task_id or task_title is required');

  // Get title before deleting
  const { data: existing } = await supabase.from('workload_tasks').select('title').eq('id', taskId).single();
  const { error } = await supabase.from('workload_tasks').delete().eq('id', taskId);
  if (error) throw new Error(`Failed to delete task: ${error.message}`);
  return { result: `Task "${existing?.title || taskId}" deleted` };
}

async function handleCreateProject(supabase: any, companyId: string, inputs: any) {
  if (!inputs.name) throw new Error('name is required');

  let areaId = inputs.area_id;
  if (!areaId && inputs.area_name) {
    const { data: areas } = await supabase.from('workload_areas').select('id, name').eq('company_id', companyId);
    const match = fuzzyMatch(inputs.area_name, areas || []);
    if (match) areaId = match.id;
  }
  if (!areaId) {
    // Use first area as default
    const { data: areas } = await supabase.from('workload_areas').select('id').eq('company_id', companyId).order('sort_order').limit(1);
    if (areas?.length) areaId = areas[0].id;
    else throw new Error('No workload areas found');
  }

  const { data, error } = await supabase
    .from('workload_projects')
    .insert({ area_id: areaId, name: inputs.name, description: inputs.description || null })
    .select('id, name, area_id')
    .single();

  if (error) throw new Error(`Failed to create project: ${error.message}`);
  return { project: data, result: `Project "${inputs.name}" created` };
}

/** Lightweight AI extraction of workload inputs from raw user message */
async function extractWorkloadInputs(
  rawMessage: string,
  userContext: string,
  intentHint: string,
  agentConfig?: { model?: string; system_prompt?: string; temperature?: string },
): Promise<{ action?: string; title?: string; project_name?: string; assignee_name?: string; priority?: string; due_date_hint?: string; details?: string } | null> {
  const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
  if (!LOVABLE_API_KEY) return null;

  const extractionModel = agentConfig?.model || 'google/gemini-2.5-flash-lite';
  const systemContent = agentConfig?.system_prompt
    ? `${agentConfig.system_prompt}\n\nIntent hint: ${intentHint}\n${userContext}`
    : `You are a task/workload input extractor. Given a user message and their context, extract workload management parameters. Return ONLY the function call.\n\nIntent hint: ${intentHint}\n${userContext}`;

  try {
    const bodyPayload: any = {
      model: extractionModel,
      messages: [
        { role: 'system', content: systemContent },
        { role: 'user', content: rawMessage },
      ],
      tools: [{
        type: 'function',
        function: {
          name: 'extract_workload',
          description: 'Extract workload management parameters from the user message',
          parameters: {
            type: 'object',
            properties: {
              action: { type: 'string', enum: ['create_task', 'update_task', 'delete_task', 'list_tasks', 'create_project', 'list_projects', 'list_areas'], description: 'What action to perform' },
              title: { type: 'string', description: 'Task or project title' },
              project_name: { type: 'string', description: 'Project to create task in' },
              assignee_name: { type: 'string', description: 'Person to assign to' },
              priority: { type: 'string', enum: ['none', 'low', 'medium', 'high', 'urgent'], description: 'Task priority' },
              due_date_hint: { type: 'string', description: 'When it is due, e.g. "tomorrow", "next Friday"' },
              details: { type: 'string', description: 'Additional task details or notes' },
              task_title: { type: 'string', description: 'For update/delete: the title of the existing task to modify' },
              completed: { type: 'boolean', description: 'For update: mark task as complete or not' },
            },
            required: ['action'],
            additionalProperties: false,
          },
        },
      }],
      tool_choice: { type: 'function', function: { name: 'extract_workload' } },
    };
    if (agentConfig?.temperature) bodyPayload.temperature = parseFloat(agentConfig.temperature);

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bodyPayload),
    });

    if (!response.ok) return null;
    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) return null;
    return JSON.parse(toolCall.function.arguments);
  } catch (err) {
    console.error('Failed to extract workload inputs:', err);
    return null;
  }
}

// ─── Main Handler ───

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    
    // === SMART TOOL AGENT: self-extract inputs from raw_message if action is missing ===
    if (body.raw_message && !body.action) {
      console.log('Workload-manage: extracting inputs from raw_message via AI');
      const extracted = await extractWorkloadInputs(body.raw_message, body.user_context || '', body.intent_hint || '', body.agent_config);
      if (extracted) {
        Object.assign(body, extracted);
        console.log('Extracted workload inputs:', JSON.stringify(extracted));
      }
    }
    
    const { action, company_id, user_id, ...params } = body;

    if (!action) {
      return new Response(JSON.stringify({ error: 'action is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!company_id) {
      return new Response(JSON.stringify({ error: 'company_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`workload-manage: action=${action}, company=${company_id}`);

    let result: any;

    switch (action) {
      case 'list_areas':
        result = await handleListAreas(supabase, company_id);
        break;
      case 'list_projects':
        result = await handleListProjects(supabase, company_id, params);
        break;
      case 'list_tasks':
        result = await handleListTasks(supabase, company_id, params);
        break;
      case 'create_task':
        result = await handleCreateTask(supabase, company_id, user_id, params);
        break;
      case 'update_task':
        result = await handleUpdateTask(supabase, company_id, params);
        break;
      case 'delete_task':
        result = await handleDeleteTask(supabase, company_id, params);
        break;
      case 'create_project':
        result = await handleCreateProject(supabase, company_id, params);
        break;
      default:
        return new Response(JSON.stringify({ error: `Unknown action: ${action}` }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('workload-manage error:', e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
