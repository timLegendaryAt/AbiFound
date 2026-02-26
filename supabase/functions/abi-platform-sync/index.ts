import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const ABIVC_API_URL = 'https://tetsfoujvgsiierfqgjh.supabase.co/functions/v1/abi-platform-api';
const ABICORE_API_URL = 'https://rgcsgcljvvfqgnfypelx.supabase.co/functions/v1/abi-platform-api';

interface RequestBody {
  action: string;
  data?: Record<string, unknown>;
}

function maskSecret(secret: string): string {
  if (secret.length <= 8) return '***';
  return `${secret.slice(0, 4)}...${secret.slice(-4)}`;
}

async function callPlatformApi(
  url: string,
  secret: string,
  action: string,
  payload?: Record<string, unknown>
) {
  const startTime = Date.now();
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-platform-secret': secret,
    },
    body: JSON.stringify({ action, payload }),
  });
  const endTime = Date.now();
  const responseData = await response.json();
  
  return {
    response,
    responseData,
    responseTimeMs: endTime - startTime,
  };
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  // Verify user is authenticated and is admin
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response(
      JSON.stringify({ success: false, error: 'Unauthorized' }),
      {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const token = authHeader.replace('Bearer ', '');
  const { data: claimsData, error: claimsError } = await supabase.auth.getUser(token);

  if (claimsError || !claimsData?.user) {
    return new Response(
      JSON.stringify({ success: false, error: 'Unauthorized' }),
      {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const userId = claimsData.user.id;

  // Check if user is admin
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .eq('role', 'admin')
    .single();

  if (!roleData) {
    return new Response(
      JSON.stringify({ success: false, error: 'Admin access required' }),
      {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  let action = 'unknown';

  try {
    const body: RequestBody = await req.json();
    action = body.action || 'unknown';

    const abifoundSecret = Deno.env.get('ABIFOUND_API_SECRET');
    const abicoreSecret = Deno.env.get('ABICORE_API_SECRET');

    // ==================== AbiVC Actions ====================
    switch (action) {
      case 'test-connection': {
        if (!abifoundSecret) {
          throw new Error('ABIFOUND_API_SECRET not configured');
        }

        const { response, responseData, responseTimeMs } = await callPlatformApi(
          ABIVC_API_URL,
          abifoundSecret,
          'health'
        );

        // Log the operation
        await supabase.from('platform_sync_log').insert({
          direction: 'outbound',
          action: 'test-connection',
          status: response.ok ? 'success' : 'error',
          request_data: { 
            action: 'health',
            target_url: ABIVC_API_URL,
            secret_used: maskSecret(abifoundSecret),
          },
          response_data: {
            ...responseData,
            http_status: response.status,
            response_time_ms: responseTimeMs,
          },
          error_message: response.ok ? null : `HTTP ${response.status}: ${responseData?.error || 'Unknown error'}`,
        });

        if (!response.ok) {
          return new Response(
            JSON.stringify({
              success: false,
              error: `Connection failed: HTTP ${response.status} - ${responseData?.error || 'Unknown error'}`,
              data: responseData,
              debug: {
                target_url: ABIVC_API_URL,
                secret_used: maskSecret(abifoundSecret),
                response_time_ms: responseTimeMs,
                http_status: response.status,
              },
            }),
            {
              status: 200,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }

        return new Response(
          JSON.stringify({
            success: true,
            connected: true,
            data: {
              remote_status: responseData.data?.status || 'unknown',
              timestamp: new Date().toISOString(),
            },
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      case 'debug-connection': {
        if (!abifoundSecret) {
          throw new Error('ABIFOUND_API_SECRET not configured');
        }

        const debugInfo: Record<string, unknown> = {
          target_url: ABIVC_API_URL,
          secret_configured: !!abifoundSecret,
          secret_preview: abifoundSecret ? maskSecret(abifoundSecret) : 'NOT SET',
          secret_length: abifoundSecret?.length || 0,
          timestamp: new Date().toISOString(),
        };

        try {
          const { response: healthResponse, responseData: healthData, responseTimeMs: healthTime } = 
            await callPlatformApi(ABIVC_API_URL, abifoundSecret, 'health');

          debugInfo.health_check = {
            status: healthResponse.status,
            ok: healthResponse.ok,
            response_time_ms: healthTime,
            response: healthData,
          };

          const { response: verifyResponse, responseData: verifyData } = 
            await callPlatformApi(ABIVC_API_URL, abifoundSecret, 'verify-secret');

          debugInfo.secret_verification = {
            status: verifyResponse.status,
            ok: verifyResponse.ok,
            response: verifyData,
          };
        } catch (fetchError) {
          debugInfo.fetch_error = fetchError instanceof Error ? fetchError.message : 'Unknown fetch error';
        }

        await supabase.from('platform_sync_log').insert({
          direction: 'outbound',
          action: 'debug-connection',
          status: 'info',
          request_data: { action: 'debug-connection' },
          response_data: debugInfo,
          error_message: null,
        });

        return new Response(
          JSON.stringify({ success: true, debug: debugInfo }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      // ==================== AbiCore Actions ====================
      case 'test-abicore': {
        if (!abicoreSecret) {
          throw new Error('ABICORE_API_SECRET not configured');
        }

        const { response, responseData, responseTimeMs } = await callPlatformApi(
          ABICORE_API_URL,
          abicoreSecret,
          'health'
        );

        await supabase.from('platform_sync_log').insert({
          direction: 'outbound',
          action: 'test-abicore',
          status: response.ok ? 'success' : 'error',
          request_data: { 
            action: 'health',
            target_url: ABICORE_API_URL,
            secret_used: maskSecret(abicoreSecret),
          },
          response_data: {
            ...responseData,
            http_status: response.status,
            response_time_ms: responseTimeMs,
          },
          error_message: response.ok ? null : `HTTP ${response.status}: ${responseData?.error || 'Unknown error'}`,
        });

        if (!response.ok) {
          return new Response(
            JSON.stringify({
              success: false,
              error: `Connection failed: HTTP ${response.status} - ${responseData?.error || 'Unknown error'}`,
              data: responseData,
              debug: {
                target_url: ABICORE_API_URL,
                secret_used: maskSecret(abicoreSecret),
                response_time_ms: responseTimeMs,
                http_status: response.status,
              },
            }),
            {
              status: 200,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }

        return new Response(
          JSON.stringify({
            success: true,
            connected: true,
            data: {
              remote_status: responseData.data?.status || 'unknown',
              timestamp: new Date().toISOString(),
            },
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      case 'debug-abicore': {
        if (!abicoreSecret) {
          throw new Error('ABICORE_API_SECRET not configured');
        }

        const debugInfo: Record<string, unknown> = {
          target_url: ABICORE_API_URL,
          secret_configured: !!abicoreSecret,
          secret_preview: abicoreSecret ? maskSecret(abicoreSecret) : 'NOT SET',
          secret_length: abicoreSecret?.length || 0,
          timestamp: new Date().toISOString(),
        };

        try {
          const { response: healthResponse, responseData: healthData, responseTimeMs: healthTime } = 
            await callPlatformApi(ABICORE_API_URL, abicoreSecret, 'health');

          debugInfo.health_check = {
            status: healthResponse.status,
            ok: healthResponse.ok,
            response_time_ms: healthTime,
            response: healthData,
          };

          const { response: verifyResponse, responseData: verifyData } = 
            await callPlatformApi(ABICORE_API_URL, abicoreSecret, 'verify-secret');

          debugInfo.secret_verification = {
            status: verifyResponse.status,
            ok: verifyResponse.ok,
            response: verifyData,
          };

          // Also try get_status for AbiCore capabilities
          const { response: statusResponse, responseData: statusData } = 
            await callPlatformApi(ABICORE_API_URL, abicoreSecret, 'get_status');

          debugInfo.capabilities = {
            status: statusResponse.status,
            ok: statusResponse.ok,
            response: statusData,
          };
        } catch (fetchError) {
          debugInfo.fetch_error = fetchError instanceof Error ? fetchError.message : 'Unknown fetch error';
        }

        await supabase.from('platform_sync_log').insert({
          direction: 'outbound',
          action: 'debug-abicore',
          status: 'info',
          request_data: { action: 'debug-abicore' },
          response_data: debugInfo,
          error_message: null,
        });

        return new Response(
          JSON.stringify({ success: true, debug: debugInfo }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      case 'get-abicore-status': {
        if (!abicoreSecret) {
          throw new Error('ABICORE_API_SECRET not configured');
        }

        const { response, responseData, responseTimeMs } = await callPlatformApi(
          ABICORE_API_URL,
          abicoreSecret,
          'get_status'
        );

        await supabase.from('platform_sync_log').insert({
          direction: 'outbound',
          action: 'get-abicore-status',
          status: response.ok ? 'success' : 'error',
          request_data: { action: 'get_status', target_url: ABICORE_API_URL },
          response_data: responseData,
          error_message: response.ok ? null : `HTTP ${response.status}`,
        });

        return new Response(
          JSON.stringify({
            success: response.ok,
            data: responseData,
            response_time_ms: responseTimeMs,
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      case 'sync-to-abicore': {
        if (!abicoreSecret) {
          throw new Error('ABICORE_API_SECRET not configured');
        }

        const payload = body.data;
        if (!payload) {
          throw new Error('No data provided for sync');
        }

        const { response, responseData, responseTimeMs } = await callPlatformApi(
          ABICORE_API_URL,
          abicoreSecret,
          'sync_company',
          payload
        );

        await supabase.from('platform_sync_log').insert({
          direction: 'outbound',
          action: 'sync-to-abicore',
          status: response.ok ? 'success' : 'error',
          request_data: { action: 'sync_company', payload },
          response_data: responseData,
          error_message: response.ok ? null : `HTTP ${response.status}`,
        });

        return new Response(
          JSON.stringify({
            success: response.ok,
            data: responseData,
            response_time_ms: responseTimeMs,
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      default:
        return new Response(
          JSON.stringify({ success: false, error: `Unknown action: ${action}` }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    await supabase.from('platform_sync_log').insert({
      direction: 'outbound',
      action,
      status: 'error',
      error_message: errorMessage,
    });

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
