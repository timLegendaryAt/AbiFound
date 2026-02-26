import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { document_id, company_id } = await req.json();
    if (!document_id || !company_id) {
      return new Response(JSON.stringify({ error: "document_id and company_id are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY")!;

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Fetch the document record
    const { data: doc, error: docError } = await supabase
      .from("company_documents")
      .select("*")
      .eq("id", document_id)
      .eq("company_id", company_id)
      .single();

    if (docError || !doc) {
      return new Response(JSON.stringify({ error: "Document not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Set status to processing
    await supabase
      .from("company_documents")
      .update({ extraction_status: "processing" })
      .eq("id", document_id);

    // Download the file from storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("company-documents")
      .download(doc.file_path);

    if (downloadError || !fileData) {
      await supabase
        .from("company_documents")
        .update({ extraction_status: "failed" })
        .eq("id", document_id);
      return new Response(JSON.stringify({ error: "Failed to download file" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Convert file to base64 for the AI model
    const arrayBuffer = await fileData.arrayBuffer();
    const base64Data = btoa(
      new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), "")
    );

    // Determine MIME type
    const mimeType = doc.file_type || "application/octet-stream";

    // Call Lovable AI (Gemini) to extract text
    const aiResponse = await fetch("https://api.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Extract ALL text content from this document word for word. Preserve the original formatting, structure, headings, bullet points, and paragraphs as closely as possible. Output ONLY the extracted text with no commentary, no preamble, and no summary. If the document contains tables, preserve them in a readable text format.",
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType};base64,${base64Data}`,
                },
              },
            ],
          },
        ],
        max_tokens: 16000,
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("AI API error:", errText);
      await supabase
        .from("company_documents")
        .update({ extraction_status: "failed" })
        .eq("id", document_id);
      return new Response(JSON.stringify({ error: "AI extraction failed", details: errText }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiResult = await aiResponse.json();
    const extractedText = aiResult.choices?.[0]?.message?.content || "";

    // Update the document with extracted text
    const { error: updateError } = await supabase
      .from("company_documents")
      .update({
        extracted_text: extractedText,
        extraction_status: "completed",
      })
      .eq("id", document_id);

    if (updateError) {
      console.error("Update error:", updateError);
      return new Response(JSON.stringify({ error: "Failed to save extracted text" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // If the document is tagged to an L2 datapoint, add extracted text to the revision pool
    if (doc.l2_field_key && doc.l2_domain && extractedText) {
      const { error: poolError } = await supabase
        .from("revision_pool_items")
        .insert({
          company_id: company_id,
          domain: doc.l2_domain,
          l2_field_key: doc.l2_field_key,
          content: extractedText,
          source: "document",
        });
      if (poolError) {
        console.error("Pool insert error:", poolError);
      }
    }

    return new Response(JSON.stringify({ success: true, extracted_length: extractedText.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Extraction error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
