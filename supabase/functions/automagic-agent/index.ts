// Unified Automagic Agent endpoint for testing with custom prompts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const RENDER_TOOL = {
  type: "function",
  function: {
    name: "render_json",
    description: "Analyze JSON data and return optimal rendering instructions",
    parameters: {
      type: "object",
      properties: {
        type: {
          type: "string",
          enum: ["table", "markdown", "metrics", "chart", "tree", "cards", "text", "html"],
          description: "The optimal visualization type for this data"
        },
        title: {
          type: "string",
          description: "A concise title describing the data"
        },
        description: {
          type: "string",
          description: "Brief summary of what the data represents"
        },
        tableConfig: {
          type: "object",
          description: "Configuration for table rendering (when type='table')",
          properties: {
            columns: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  key: { type: "string" },
                  label: { type: "string" },
                  format: { type: "string", enum: ["text", "number", "currency", "date", "percentage"] }
                },
                required: ["key", "label"]
              }
            },
            rows: {
              type: "array",
              items: { type: "object" }
            }
          },
          required: ["columns", "rows"]
        },
        metricsConfig: {
          type: "object",
          description: "Configuration for metrics/KPI cards (when type='metrics')",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: { type: "string" },
                  value: { type: "string" },
                  trend: { type: "string", enum: ["up", "down", "neutral"] },
                  icon: { type: "string" },
                  change: { type: "string" }
                },
                required: ["label", "value"]
              }
            }
          },
          required: ["items"]
        },
        chartConfig: {
          type: "object",
          description: "Configuration for chart visualization (when type='chart')",
          properties: {
            chartType: { type: "string", enum: ["bar", "line", "pie", "area"] },
            data: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  value: { type: "number" }
                },
                required: ["name", "value"]
              }
            },
            xKey: { type: "string" },
            yKey: { type: "string" },
            title: { type: "string" }
          },
          required: ["chartType", "data", "xKey", "yKey"]
        },
        markdownContent: {
          type: "string",
          description: "Formatted markdown content (when type='markdown')"
        },
        treeData: {
          type: "object",
          description: "Nested object structure for tree view (when type='tree')"
        },
        cardsConfig: {
          type: "object",
          description: "Configuration for card grid layout (when type='cards')",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  subtitle: { type: "string" },
                  content: { type: "string" },
                  icon: { type: "string" }
                },
                required: ["title", "content"]
              }
            }
          },
          required: ["items"]
        },
        textContent: {
          type: "string",
          description: "Plain text content (when type='text')"
        },
        htmlContent: {
          type: "string",
          description: "Complete HTML with inline Tailwind CSS classes and {{field:KEY}} placeholders for rich custom visualizations (when type='html'). Use {{#each ARRAY_KEY}}...{{/each}} for repeating data. Use semantic dark mode colors."
        }
      },
      required: ["type"]
    }
  }
};

interface AgentRequest {
  jsonData: unknown;
  systemPrompt: string;
  userRequest?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { jsonData, systemPrompt, userRequest }: AgentRequest = await req.json();
    
    if (!jsonData) {
      return new Response(
        JSON.stringify({ error: "jsonData is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!systemPrompt) {
      return new Response(
        JSON.stringify({ error: "systemPrompt is required" }),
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

    // Prepare JSON string for analysis
    const jsonString = typeof jsonData === 'string' ? jsonData : JSON.stringify(jsonData, null, 2);
    
    // Truncate if too large (keep under ~4000 chars for efficiency)
    const truncatedJson = jsonString.length > 4000 
      ? jsonString.slice(0, 4000) + "\n... [truncated]" 
      : jsonString;

    // Build user prompt based on whether there's a user request
    let userPrompt: string;
    if (userRequest && userRequest.trim()) {
      userPrompt = `User request: "${userRequest}"

Data to analyze and visualize:
\`\`\`json
${truncatedJson}
\`\`\`

Follow the design guidelines and honor the user's request. Use the render_json tool to return structured rendering instructions.`;
    } else {
      userPrompt = `Analyze this JSON data and return the optimal rendering instruction:

\`\`\`json
${truncatedJson}
\`\`\`

Use the render_json tool to return structured rendering instructions.`;
    }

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
        JSON.stringify({ error: "AI analysis failed" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const result = await response.json();
    
    // Extract tool call arguments
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall || toolCall.function.name !== "render_json") {
      // Fallback to text display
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
    console.error("automagic-agent error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

