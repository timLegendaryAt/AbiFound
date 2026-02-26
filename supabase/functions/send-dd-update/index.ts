import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface DDUpdatePayload {
  item_id: string;
  completed?: boolean;
  founder_response?: string;
  attachment_urls?: string[];
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

  try {
    // Verify user authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabaseUser.auth.getUser(token);
    
    if (claimsError || !claimsData?.user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.user.id;

    // Parse request body
    const body: DDUpdatePayload = await req.json();
    const { item_id, completed, founder_response, attachment_urls } = body;

    if (!item_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required field: item_id' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Processing DD update:', { item_id, completed, has_response: !!founder_response, attachments_count: attachment_urls?.length || 0 });

    // Get the item and verify the user has access via their company
    const { data: item, error: itemError } = await supabaseAdmin
      .from('diligence_items')
      .select(`
        id,
        external_item_id,
        status,
        founder_response,
        attachment_urls,
        plan_id
      `)
      .eq('id', item_id)
      .single();

    if (itemError || !item) {
      console.error('Item not found:', itemError);
      return new Response(
        JSON.stringify({ success: false, error: 'Diligence item not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get the plan details
    const { data: plan, error: planError } = await supabaseAdmin
      .from('diligence_plans')
      .select('id, external_plan_id, company_id, progress_percentage')
      .eq('id', item.plan_id)
      .single();

    if (planError || !plan) {
      console.error('Plan not found:', planError);
      return new Response(
        JSON.stringify({ success: false, error: 'Diligence plan not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify user belongs to the company
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('company_id')
      .eq('user_id', userId)
      .single();

    if (profileError || !profile || profile.company_id !== plan.company_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'Access denied' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Update the item in our database
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (completed !== undefined) {
      updateData.status = completed ? 'submitted' : 'in_progress';
      if (completed) {
        updateData.completed_at = new Date().toISOString();
      } else {
        updateData.completed_at = null;
      }
    }

    if (founder_response !== undefined) {
      updateData.founder_response = founder_response;
    }

    if (attachment_urls !== undefined) {
      updateData.attachment_urls = attachment_urls;
    }

    const { error: updateError } = await supabaseAdmin
      .from('diligence_items')
      .update(updateData)
      .eq('id', item_id);

    if (updateError) {
      console.error('Error updating item:', updateError);
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to update item' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Item updated locally:', item_id);

    // Get AbiVC API URL from app settings
    const { data: apiSetting } = await supabaseAdmin
      .from('app_settings')
      .select('value')
      .eq('key', 'abivc_api_url')
      .maybeSingle();

    const abifoundSecret = Deno.env.get('ABIFOUND_API_SECRET');

    // Only sync to AbiVC if we have the API URL and secret configured
    if (apiSetting?.value && abifoundSecret && plan.external_plan_id && item.external_item_id) {
      try {
        const abivcPayload = {
          action: 'receive_dd_update',
          payload: {
            plan_uuid: plan.external_plan_id,
            item_uuid: item.external_item_id,
            completed: completed ?? (updateData.status === 'submitted' || updateData.status === 'approved'),
            founder_response: founder_response || item.founder_response,
            attachments: attachment_urls || item.attachment_urls || [],
            updated_at: new Date().toISOString(),
          },
        };

        console.log('Sending update to AbiVC:', { plan_uuid: plan.external_plan_id, item_uuid: item.external_item_id });

        const abivcResponse = await fetch(apiSetting.value, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-platform-secret': abifoundSecret,
          },
          body: JSON.stringify(abivcPayload),
        });

        if (abivcResponse.ok) {
          const abivcResult = await abivcResponse.json();
          console.log('AbiVC response:', abivcResult);

          // Update progress percentage if returned
          if (abivcResult.new_progress !== undefined) {
            await supabaseAdmin
              .from('diligence_plans')
              .update({ progress_percentage: abivcResult.new_progress })
              .eq('id', plan.id);
            console.log('Updated progress_percentage to:', abivcResult.new_progress);
          }

          // Log successful sync
          await supabaseAdmin.from('platform_sync_log').insert({
            direction: 'outbound',
            action: 'send_dd_update',
            status: 'success',
            request_data: abivcPayload,
            response_data: abivcResult,
          });

          return new Response(
            JSON.stringify({
              success: true,
              synced: true,
              new_progress: abivcResult.new_progress,
            }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        } else {
          const errorText = await abivcResponse.text();
          console.error('AbiVC sync failed:', abivcResponse.status, errorText);

          // Log failed sync
          await supabaseAdmin.from('platform_sync_log').insert({
            direction: 'outbound',
            action: 'send_dd_update',
            status: 'error',
            request_data: abivcPayload,
            error_message: `AbiVC returned ${abivcResponse.status}: ${errorText}`,
          });
        }
      } catch (syncError) {
        console.error('Error syncing to AbiVC:', syncError);
        // Log sync error
        await supabaseAdmin.from('platform_sync_log').insert({
          direction: 'outbound',
          action: 'send_dd_update',
          status: 'error',
          request_data: { item_id, plan_uuid: plan.external_plan_id },
          error_message: syncError instanceof Error ? syncError.message : 'Unknown sync error',
        });
      }
    } else {
      console.log('AbiVC sync skipped - missing config or external IDs:', {
        has_api_url: !!apiSetting?.value,
        has_secret: !!abifoundSecret,
        has_external_plan_id: !!plan.external_plan_id,
        has_external_item_id: !!item.external_item_id,
      });
    }

    // Return success even if AbiVC sync failed (local update succeeded)
    return new Response(
      JSON.stringify({ success: true, synced: false }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in send-dd-update:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Internal server error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
