import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const token = authHeader.replace("Bearer ", "");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const isServiceCall = token === serviceRoleKey;

    const body = await req.json();
    const { messages, company_id: bodyCompanyId } = body;

    let company_id: string;

    if (isServiceCall) {
      if (!bodyCompanyId) {
        return new Response(
          JSON.stringify({ needs_action: false }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      company_id = bodyCompanyId;
    } else {
      const { data: claimsData, error: claimsError } = await supabaseAdmin.auth.getUser(token);
      if (claimsError || !claimsData?.user) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("company_id")
        .eq("user_id", claimsData.user.id)
        .single();

      if (!profile?.company_id) {
        return new Response(
          JSON.stringify({ needs_action: false }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      company_id = profile.company_id;
    }

    // Fetch active tools (excluding abi-chat which is the default fallback)
    const { data: tools, error: toolsErr } = await supabaseAdmin
      .from("orchestrator_tools")
      .select("name, description")
      .eq("company_id", company_id)
      .eq("is_active", true)
      .neq("name", "abi-chat");

    if (toolsErr || !tools || tools.length === 0) {
      return new Response(
        JSON.stringify({ needs_action: false }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build a compact tool catalog
    const toolCatalog = tools
      .map((t: any) => `- ${t.name}: ${t.description}`)
      .join("\n");

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const recentMessages = (messages || []).slice(-3);

    const systemPrompt = `You are a routing classifier. Given the user's message and a list of available action tools, determine whether the user wants to TAKE AN ACTION (that requires one of these tools) or just have a CONVERSATION.

Available action tools:
${toolCatalog}

Rules:
- Return needs_action=true ONLY if the user's message clearly requires one of the listed tools
- Conversational messages (greetings, questions about concepts, opinions, general knowledge) → needs_action=false
- Requests to DO something (send, schedule, check calendar, reschedule, cancel, message someone) → needs_action=true
- When in doubt, return needs_action=false (the default chat handler can answer most questions)`;

    const aiResponse = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash-lite",
          messages: [
            { role: "system", content: systemPrompt },
            ...recentMessages,
          ],
          tools: [
            {
              type: "function",
              function: {
                name: "route_decision",
                description: "Decide whether the user's message requires an action tool or is just conversation.",
                parameters: {
                  type: "object",
                  properties: {
                    needs_action: {
                      type: "boolean",
                      description: "true if the user wants to take an action using one of the available tools, false if it's just conversation.",
                    },
                  },
                  required: ["needs_action"],
                  additionalProperties: false,
                },
              },
            },
          ],
          tool_choice: {
            type: "function",
            function: { name: "route_decision" },
          },
        }),
      }
    );

    if (!aiResponse.ok) {
      console.error("Action router AI error:", aiResponse.status);
      return new Response(
        JSON.stringify({ needs_action: false }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];

    if (!toolCall) {
      return new Response(
        JSON.stringify({ needs_action: false }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let decision;
    try {
      decision = JSON.parse(toolCall.function.arguments);
    } catch {
      return new Response(
        JSON.stringify({ needs_action: false }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ needs_action: !!decision.needs_action }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("Action router error:", e);
    return new Response(
      JSON.stringify({ needs_action: false }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
