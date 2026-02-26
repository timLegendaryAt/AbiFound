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
    // Authenticate the user via JWT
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

    let company_id: string;

    const body = await req.json();
    const { messages, company_id: bodyCompanyId } = body;

    if (isServiceCall) {
      // Trusted server-to-server call: company_id must come from request body
      if (!bodyCompanyId) {
        return new Response(
          JSON.stringify({ is_simple: true, matched_gates: [], interim_message: null }),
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

      const userId = claimsData.user.id;

      const { data: profile, error: profileErr } = await supabaseAdmin
        .from("profiles")
        .select("company_id")
        .eq("user_id", userId)
        .single();

      if (profileErr || !profile?.company_id) {
        return new Response(
          JSON.stringify({ is_simple: true, matched_gates: [], interim_message: null }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      company_id = profile.company_id;
    }

    // Fetch active condition gates for this company (reuse supabaseAdmin from auth above)

    const { data: gates, error: gatesErr } = await supabaseAdmin
      .from("condition_gates")
      .select("*")
      .eq("company_id", company_id)
      .eq("is_active", true)
      .order("priority", { ascending: false });

    if (gatesErr) {
      console.error("Failed to fetch gates:", gatesErr);
      return new Response(
        JSON.stringify({ is_simple: true, matched_gates: [], interim_message: null }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!gates || gates.length === 0) {
      return new Response(
        JSON.stringify({ is_simple: true, matched_gates: [], interim_message: null }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Also check for company-level classifier config
    const { data: configRows } = await supabaseAdmin
      .from("company_settings")
      .select("key, value")
      .eq("company_id", company_id)
      .in("key", ["intent_classifier_model", "intent_classifier_system_prompt"]);

    const config: Record<string, string> = {};
    (configRows || []).forEach((r: any) => {
      if (r.value) config[r.key] = r.value;
    });

    const model = config.intent_classifier_model || "google/gemini-2.5-flash-lite";

    // Build gate descriptions for the classifier
    const gateDescriptions = gates.map((g: any, i: number) => ({
      index: i,
      id: g.id,
      name: g.name,
      description: g.description || "",
      condition: g.condition_prompt || "",
      confidence_threshold: g.confidence_threshold,
      execution_target: g.execution_target,
      agent_name: g.agent_name,
    }));

    // Take last 3 messages for context
    const recentMessages = (messages || []).slice(-3);

    const systemPrompt =
      config.intent_classifier_system_prompt ||
      `You are an intent classification system. You analyze user messages and determine which system capabilities (gates) should be triggered.

You have access to these gates:
${gateDescriptions
  .map(
    (g: any) =>
      `- Gate "${g.name}" (index ${g.index}): ${g.condition}${g.description ? ` — ${g.description}` : ""}`
  )
  .join("\n")}

Analyze the user's message and determine:
1. Whether this is a simple conversational message (is_simple = true) or requires triggering one or more gates
2. Which gates match the user's intent, with confidence scores (0-100)
3. A brief interim message to show the user while the system processes their request

IMPORTANT: Only match gates where your confidence genuinely exceeds the gate's threshold. Do not force matches.`;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const aiResponse = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            ...recentMessages,
          ],
          tools: [
            {
              type: "function",
              function: {
                name: "classify_intent",
                description:
                  "Classify the user's intent and determine which gates should be triggered.",
                parameters: {
                  type: "object",
                  properties: {
                    is_simple: {
                      type: "boolean",
                      description:
                        "True if this is a simple conversational message that doesn't require any gate.",
                    },
                    matched_gates: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          gate_index: {
                            type: "number",
                            description: "The index of the matched gate.",
                          },
                          confidence: {
                            type: "number",
                            description:
                              "Confidence score 0-100 that this gate should fire.",
                          },
                        },
                        required: ["gate_index", "confidence"],
                        additionalProperties: false,
                      },
                    },
                    interim_message: {
                      type: "string",
                      description:
                        "A brief message to show the user while processing. Null if is_simple.",
                    },
                  },
                  required: ["is_simple", "matched_gates", "interim_message"],
                  additionalProperties: false,
                },
              },
            },
          ],
          tool_choice: {
            type: "function",
            function: { name: "classify_intent" },
          },
        }),
      }
    );

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("AI gateway error:", aiResponse.status, errText);
      // Fallback to simple
      return new Response(
        JSON.stringify({ is_simple: true, matched_gates: [], interim_message: null }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const aiData = await aiResponse.json();

    // Extract tool call result
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      return new Response(
        JSON.stringify({ is_simple: true, matched_gates: [], interim_message: null }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let classification;
    try {
      classification = JSON.parse(toolCall.function.arguments);
    } catch {
      return new Response(
        JSON.stringify({ is_simple: true, matched_gates: [], interim_message: null }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Filter gates by confidence threshold and deduplicate by agent_name
    const matchedGates: any[] = [];
    const seenAgents = new Set<string>();

    const sortedMatches = (classification.matched_gates || [])
      .filter((m: any) => {
        const gate = gateDescriptions[m.gate_index];
        return gate && m.confidence >= gate.confidence_threshold;
      })
      .sort((a: any, b: any) => {
        const gA = gateDescriptions[a.gate_index];
        const gB = gateDescriptions[b.gate_index];
        // Sort by priority (higher first), gateDescriptions already sorted by priority
        return a.gate_index - b.gate_index;
      });

    for (const match of sortedMatches) {
      const gate = gateDescriptions[match.gate_index];
      const dedupeKey = gate.agent_name || gate.id;
      if (seenAgents.has(dedupeKey)) continue;
      seenAgents.add(dedupeKey);

      matchedGates.push({
        gate_id: gate.id,
        gate_name: gate.name,
        description: gate.description,
        confidence: match.confidence,
        execution_target: gate.execution_target,
        agent_name: gate.agent_name,
        model: gates[match.gate_index]?.model || null,
        response_template: gates[match.gate_index]?.response_template || null,
        streaming_response: gates[match.gate_index]?.streaming_response || null,
      });
    }

    const isSimple = classification.is_simple || matchedGates.length === 0;

    return new Response(
      JSON.stringify({
        is_simple: isSimple,
        matched_gates: matchedGates,
        interim_message: isSimple ? null : classification.interim_message,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("Intent classifier error:", e);
    return new Response(
      JSON.stringify({ is_simple: true, matched_gates: [], interim_message: null }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
