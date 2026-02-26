import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// --- Field metadata extraction (never sends raw data to AI for HTML) ---
function extractFieldSchema(data: unknown, depth = 0): string {
  const indent = '  '.repeat(depth);
  if (Array.isArray(data)) {
    if (data.length === 0) return 'Empty array';
    const sample = data[0];
    if (sample && typeof sample === 'object') {
      const fields = Object.entries(sample as Record<string, unknown>).map(([key, val]) => {
        if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'object' && val[0] != null) {
          const subSchema = extractFieldSchema(val, depth + 2);
          return `${indent}  - ${key}: ${subSchema}`;
        }
        const type = Array.isArray(val) ? `array of ${val.length} items` : typeof val;
        return `${indent}  - ${key} (${type})`;
      });
      return `array of ${data.length} objects\n${indent}Fields per object:\n${fields.join('\n')}`;
    }
    return `array of ${data.length} ${typeof data[0]} values`;
  }
  if (data && typeof data === 'object') {
    const fields = Object.entries(data as Record<string, unknown>).map(([key, val]) => {
      if (Array.isArray(val)) {
        if (val.length > 0 && typeof val[0] === 'object' && val[0] != null) {
          const subSchema = extractFieldSchema(val, depth + 1);
          return `${indent}  - ${key}: ${subSchema}`;
        }
        return `${indent}  - ${key}: array of ${val.length} items`;
      }
      if (val && typeof val === 'object') {
        const subSchema = extractFieldSchema(val, depth + 1);
        return `${indent}  - ${key}: ${subSchema}`;
      }
      return `${indent}  - ${key} (${typeof val})`;
    });
    return `${depth === 0 ? 'Data structure: ' : ''}object\n${indent}Fields:\n${fields.join('\n')}`;
  }
  return `${typeof data}`;
}

const RENDER_TOOL = {
  type: "function",
  function: {
    name: "render_json",
    description: "Analyze JSON data and return optimal rendering instructions as an HTML template",
    parameters: {
      type: "object",
      properties: {
        type: {
          type: "string",
          enum: ["html", "text"],
          description: "The visualization type — use 'html' for rich templates, 'text' for plain fallback"
        },
        title: { type: "string", description: "A concise title describing the data" },
        description: { type: "string", description: "Brief summary of what the data represents" },
        htmlContent: {
          type: "string",
          description: "HTML TEMPLATE with {{field:KEY}} placeholders and {{#each ARRAY_KEY}}...{{/each}} blocks. Use semantic Tailwind classes. NEVER include literal data values."
        },
        textContent: { type: "string", description: "Plain text content (when type='text')" }
      },
      required: ["type"]
    }
  }
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { jsonData, contextHint, styleTemplate, userInstruction } = await req.json();
    
    if (!jsonData) {
      return new Response(
        JSON.stringify({ error: "jsonData is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "LOVABLE_API_KEY is not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const jsonString = typeof jsonData === 'string' ? jsonData : JSON.stringify(jsonData, null, 2);
    const truncatedJson = jsonString.length > 4000 
      ? jsonString.slice(0, 4000) + "\n... [truncated]" 
      : jsonString;

    // preferHtml kept for reference but metadata is always sent now
    const preferHtml = true; // Always send metadata

    const DEFAULT_SYSTEM_PROMPT = `You are "VizDesigner", an expert product designer + front-end visualization engineer.

GOAL
Given arbitrary incoming JSON field schema, generate a beautiful, interactive, spacious UI specification.

NON-NEGOTIABLES
- Use progressive disclosure for large data (collapsible sections, expandable rows concept).
- The result must feel interactive and graphical (not a wall of text).
- Prioritize clarity + spaciousness: generous padding, section headers, meaningful grouping.

DEFAULT UI FEEL
- Airy layout: large spacing, subtle borders, soft shadows, calm neutral background.
- Clear hierarchy: section headers, subtext, and consistent alignment.

For metrics, format values nicely (add currency symbols, percentages, etc.).
For charts, render them as styled HTML grids or bar representations — do NOT use chart type.`;

    // Mandatory rules suffix — always appended, even if admin overrides the prompt
    const MANDATORY_RULES_SUFFIX = `

MANDATORY RULES (these override any conflicting instructions above):

USER INSTRUCTION PRIORITY (CRITICAL):
- The user's design instructions are the HIGHEST priority — above all defaults below.
- If the user says "no", "not", "exclude", "hide", "skip", "clean", or "without" for ANY element
  (titles, scores, fields, headers, sections), DO NOT include that element.
- "No titles" = omit title elements. "No scores" = omit score fields. "Clean" = minimal, stripped-down.
- Include remaining data fields by default, but NEVER override user exclusions or layout instructions.

CRITICAL OUTPUT RULE:
- ALWAYS use type='html' with htmlContent.
- NEVER use type='table', 'cards', 'metrics', or 'chart' — these types cannot support templates.
- Your htmlContent MUST use {{field:KEY}} and {{#each ARRAY_KEY}}...{{/each}} for ALL data.

TEMPLATE PLACEHOLDER RULES:
- Use {{field:FIELD_KEY}} for every data value. NEVER insert literal data values.
- For repeating data (arrays): wrap with {{#each ARRAY_KEY}}...{{/each}} blocks.
- The FIELD_KEY must match the actual JSON property name exactly.
- The template must work identically for ANY company's data — zero hardcoded content.

DATA ISOLATION RULES:
- NEVER hardcode company names, founder names, product names, or any identifying information.
- Use generic structural labels like "Overview", "Details", "Key Metric" — not specific data values.
- All identifying information MUST come from {{field:KEY}} placeholders.

COLOR BLACKLIST (using these WILL BREAK dark mode — NEVER use them):
bg-white, bg-black, bg-slate-50, bg-slate-100, bg-slate-200, bg-slate-800, bg-slate-900
bg-gray-50, bg-gray-100, bg-gray-200, bg-gray-800, bg-gray-900
bg-zinc-50, bg-zinc-100, bg-zinc-800, bg-zinc-900, bg-neutral-50, bg-neutral-100
text-black, text-white, text-slate-500, text-slate-600, text-slate-700, text-slate-800, text-slate-900
text-gray-500, text-gray-600, text-gray-700, text-gray-800, text-gray-900
text-zinc-500, text-zinc-600, text-zinc-700, text-zinc-800, text-zinc-900
border-slate-200, border-slate-300, border-gray-200, border-gray-300, border-zinc-200, border-zinc-300

USE ONLY THESE semantic classes:
bg-card, bg-muted, bg-muted/50, bg-background, bg-primary/10, bg-primary/20
text-foreground, text-muted-foreground, text-primary, text-primary/80
border-border, border-primary/30, divide-border

SIMPLE ARRAY RULES:
- For arrays of strings or numbers (not objects), use {{this}} to reference each item's value inside {{#each}}.
- Use {{@index}} for the 1-based item number.
- Do NOT use {{field:this}} — use {{this}} directly.
- Example: {{#each tags}}<span>{{this}}</span>{{/each}}
- For root-level arrays, use the actual array key name in {{#each}}, not {{#each this}}.
- Example: if the data has key "competitors", use {{#each competitors}}.

POLYMORPHIC ARRAY FALLBACK (CRITICAL):
- Inside every {{#each}} block that uses {{#if field:KEY}} for object fields, ALWAYS include a
  {{#unless field:KEY}}...{{/unless}} fallback that renders {{this}} for plain-string arrays.
- This ensures the template works whether the array contains objects OR plain strings.
- Example: {{#each items}}{{#if field:name}}<h3>{{field:name}}</h3>{{/if}}{{#unless field:name}}<p>{{this}}</p>{{/unless}}{{/each}}

CONDITIONAL STYLING:
- To apply different classes based on a field value, use: {{#if (eq FIELD_KEY 'value')}}classes{{/if}}
- Example for color badges: {{#if (eq threat_level 'High')}}bg-red-500/10 text-destructive{{/if}}
- Only simple equality checks are supported. Do NOT use nested conditionals or complex expressions.
- The FIELD_KEY inside {{#if (eq ...)}} must match the JSON property name exactly.

OPTIONAL FIELD HANDLING:
- When a field might not exist for all companies, wrap its section with {{#if field:KEY}}...{{/if}}.
- This hides the entire section (including headings, containers, dividers) when the field is empty or missing.
- Example: {{#if field:market_research}}<div class="mt-4"><h3>Research</h3><p>{{field:market_research}}</p></div>{{/if}}
- Use {{#unless field:KEY}}...{{/unless}} to show fallback content when a field is missing.
- Example: {{#unless field:evidence}}<p class="text-muted-foreground italic">No evidence provided.</p>{{/unless}}
- ALWAYS use this for descriptive/text fields that may not be populated for every company.
- Supported syntax: {{field:KEY}}, {{#each}}, {{#if field:KEY}}, {{#unless field:KEY}}, {{#if (eq FIELD 'VALUE')}}, {{@index}}, {{this}}.
- Do NOT use any other Handlebars syntax (e.g., {{else}}, {{#with}}, {{lookup}}).
- Do NOT use {{!-- comment --}} syntax. Use no comments at all in generated HTML.

TYPOGRAPHY SCALE (MANDATORY — use ONLY these text sizes):
- Section headings: text-lg font-semibold text-foreground leading-snug
- Sub-headings: text-base font-medium text-foreground leading-snug
- Body / values: text-sm text-foreground leading-relaxed
- Labels / captions: text-xs text-muted-foreground leading-relaxed
- Emphasis: font-medium (never font-bold except section headings)
- NEVER use text-xl, text-2xl, text-3xl, text-4xl, text-5xl, or text-6xl
- NEVER use font-extrabold or font-black
- Keep spacing consistent: use gap-3, gap-4, p-4, p-5 — avoid p-8+ or gap-8+`;

    let effectiveUserInstruction = userInstruction || '';
    let systemPrompt = DEFAULT_SYSTEM_PROMPT;
    let brandSection = '';
    
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    
    if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
        const { data: settings } = await supabase
          .from('app_settings')
          .select('key, value')
          .in('key', ['automagic_system_prompt', 'brand_primary_color', 'brand_font_family', 'automagic_default_prompt']);
        
        let dbDefaultPrompt = '';
        if (settings) {
          for (const s of settings) {
            if (s.key === 'automagic_system_prompt' && s.value) {
              systemPrompt = s.value;
              console.log('[analyze-json] Using custom system prompt from database');
            }
            if (s.key === 'brand_primary_color' && s.value) {
              brandSection += `\nBRAND PRIMARY COLOR: ${s.value} — Use as primary accent color.`;
            }
            if (s.key === 'brand_font_family' && s.value) {
              brandSection += `\nBRAND FONT: ${s.value} — Reference this font family.`;
            }
            if (s.key === 'automagic_default_prompt' && s.value) {
              dbDefaultPrompt = s.value;
            }
          }
          // Use DB default prompt as fallback if no userInstruction provided
          if (!effectiveUserInstruction && dbDefaultPrompt) {
            effectiveUserInstruction = dbDefaultPrompt;
            console.log('[analyze-json] Using automagic_default_prompt as user instruction');
          }
        }
        
        if (!settings?.find(s => s.key === 'automagic_system_prompt' && s.value)) {
          console.log('[analyze-json] No custom prompt found, using default');
        }
      } catch (dbError) {
        console.error('[analyze-json] Failed to fetch settings from DB:', dbError);
      }
    }
    
    if (brandSection) {
      systemPrompt += `\n\nSITE BRANDING GUIDELINES:${brandSection}`;
    }
    
    // Always append mandatory rules — even custom prompts can't override these
    systemPrompt += MANDATORY_RULES_SUFFIX;

    // Build style template instruction if provided
    let styleInstruction = '';
    if (styleTemplate) {
      styleInstruction = `\n\nIMPORTANT: Match this template style:
Type: ${styleTemplate.type}
Template structure: ${JSON.stringify(styleTemplate)}
Generate the SAME style/type but with the field schema below. Use {{field:KEY}} placeholders, not literal values.`;
    }

    // ALWAYS send field schema -- never raw data values to AI
    const parsedData = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
    const fieldSchema = extractFieldSchema(parsedData);
    const dataSection = `FIELD SCHEMA (use these field keys as {{field:KEY}} placeholders):
${fieldSchema}`;
    console.log('[analyze-json] Always sending field metadata only');

    const userPrompt = `Analyze this JSON data and return the optimal rendering instruction:

${contextHint ? `Context hint: ${contextHint}\n\n` : ''}${effectiveUserInstruction ? `User design instructions: ${effectiveUserInstruction}\n\n` : ''}${styleInstruction}

${dataSection}

Use the render_json tool to return structured rendering instructions.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-pro-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        tools: [RENDER_TOOL],
        tool_choice: { type: "function", function: { name: "render_json" } }
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Usage limit reached. Please add credits to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      return new Response(
        JSON.stringify({ 
          instruction: { 
            type: "text", 
            textContent: jsonString,
            title: "Data",
            description: `Analysis unavailable (gateway status: ${response.status})`
          } 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const result = await response.json();
    
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall || toolCall.function.name !== "render_json") {
      return new Response(
        JSON.stringify({ 
          instruction: { 
            type: "text", 
            textContent: jsonString,
            title: "Data",
            description: "Unable to analyze - showing raw data"
          } 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const instruction = JSON.parse(toolCall.function.arguments);
    
    return new Response(
      JSON.stringify({ instruction }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("analyze-json error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
