import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-platform-secret, x-abicore-secret',
};

// SSOT Sync Payload Interfaces (from AbiCore)
interface SSOTSchemaField {
  field_key: string;
  display_name: string;
  level: string;
  field_type: string;
  is_scored: boolean;
  parent_field_key?: string;
  evaluation_method?: string;
  description?: string;
  is_primary_score?: boolean;       // When true, this L3's score is canonical for parent L2
  is_primary_description?: boolean; // When true, this L3's value is canonical for parent L2
  children?: SSOTSchemaField[];     // L2 fields contain nested L3 children
}

interface SSOTSchemaDomain {
  domain: string;
  display_name: string;
  field_count: number;
  fields: SSOTSchemaField[];
  description?: string;
  color?: string;
  icon_name?: string;
}

interface SSOTSchema {
  version: string;
  domains: SSOTSchemaDomain[];
}

// Schema Sync specific interfaces
interface SSOTContextFactDefinition {
  fact_key: string;
  display_name: string;
  fact_type: string;
  category: string;
  default_domains: string[];
  allowed_values?: string[];
}

interface SSOTChangedEntity {
  type: 'field' | 'domain' | 'context_fact_def';
  operation: 'create' | 'update' | 'delete';
  key: string;
  domain?: string;
}

interface SSOTDataField {
  field_key: string;
  display_name: string;
  level: string;
  field_type: string;
  is_scored: boolean;
  value: unknown;
  score: number | null;
  score_reasoning: string | null;
  confidence: number | null;
  updated_at: string;
  version: number;
  is_primary_score?: boolean;       // When true, this L3's score is canonical for parent L2
  is_primary_description?: boolean; // When true, this L3's value is canonical for parent L2
  children?: SSOTDataField[];       // L2 fields contain nested L3 children
}

interface SSOTDomainData {
  domain_score: number;
  domain_score_description: string;
  domain_score_reasoning: string;
  domain_description: string;
  fields: SSOTDataField[];
}

interface SSOTContextFact {
  fact_key: string;
  display_name: string;
  value: unknown;
  category: string;
  domains: string[];
}

interface SSOTChangedField extends SSOTDataField {
  domain: string;
}

interface SSOTSyncPayload {
  company_uuid: string;
  company_name: string;
  sync_type: 'full' | 'incremental';
  synced_at: string;
  schema: SSOTSchema;
  data: Record<string, SSOTDomainData>;
  context_facts: SSOTContextFact[];
  changed_domains?: string[];
  changed_fields?: SSOTChangedField[];
}

interface RequestBody {
  action: string;
  payload?: CreateUserPayload | SyncCompanyPayload | ReceiveOutputPayload | ReceiveMessagePayload | ReceiveDiligencePlanPayload | ReceiveDDPlanPayload | SSOTSyncPayload;
  data?: Record<string, unknown>;
  // Allow top-level fields for AbiCore format
  company_uuid?: string;
  company_name?: string;
  outputs?: OutputItem[];
  synced_at?: string;
  // SSOT sync fields at top level
  sync_type?: 'full' | 'incremental';
  schema?: SSOTSchema;
  context_facts?: SSOTContextFact[];
  changed_domains?: string[];
  changed_fields?: SSOTChangedField[];
  // Schema sync specific fields
  trigger?: string;
  context_fact_definitions?: SSOTContextFactDefinition[];
  changed_entity?: SSOTChangedEntity;
}

// AbiVC DD Plan payload interfaces (aligned with AbiVC spec)
interface DDItemPayload {
  item_uuid: string;          // Maps to external_item_id
  title: string;
  description?: string;
  category?: 'learning' | 'meetings' | 'materials' | 'red_flags';
  required?: boolean;
  due_date?: string | null;
  severity?: 'low' | 'medium' | 'high';
  completed?: boolean;
  sort_order?: number;
}

interface ReceiveDDPlanPayload {
  plan_uuid: string;
  company_uuid: string;
  pipeline_company_uuid?: string;
  organization_name: string;           // Maps to firm_name
  organization_logo_url?: string;      // Maps to firm_logo_url
  recipient_email?: string;
  recipient_name?: string;
  plan_name: string;                   // Maps to title
  items?: DDItemPayload[];
  progress_percentage?: number;
  synced_at?: string;
}

// Legacy interface for backward compatibility
interface DiligenceItemPayload {
  external_item_id: string;
  title: string;
  description?: string;
  category?: string;
  priority?: number;
  due_date?: string;
  sort_order?: number;
}

interface ReceiveDiligencePlanPayload {
  company_uuid: string;
  plan_uuid: string;
  firm_id: string;
  firm_name: string;
  firm_logo_url?: string;
  title: string;
  description?: string;
  due_date?: string;
  items: DiligenceItemPayload[];
  sent_at?: string;
}

interface ReceiveMessagePayload {
  message_uuid?: string;
  company_uuid: string;
  channel_uuid?: string;
  recipient_email?: string;
  recipient_name?: string;
  sender_name?: string;
  organization_name?: string;  // The firm/fund name from AbiVC
  organization_logo_url?: string;  // The firm/fund logo URL from AbiVC
  content: string;
  html_content?: string;  // Branded HTML email template content
  subject?: string;  // Message subject/title for display
  message_type?: 'accept' | 'reject' | null;  // Message type for UI styling
  sent_at?: string;
  source_organization_id?: string;
}

interface CreateUserPayload {
  user_uuid: string; // This becomes the COMPANY's id (unified UUID)
  first_name?: string;
  last_name?: string;
  email: string;
  company_name?: string;
  website?: string;
  source: string;
  created_at: string;
  intake_submissions?: IntakeSubmission[];
}

interface SyncCompanyPayload {
  company_uuid: string;
  company_data: {
    id?: string;
    name?: string;
    contact_email?: string;
    industry?: string;
    location?: string;
    website?: string;
    description?: string;
    intake_submissions?: IntakeSubmission[];
  };
  synced_at: string;
}

interface IntakeSubmission {
  field_label: string;
  field_type?: string;
  response_value?: { value: string } | Record<string, unknown>;
  stage_name?: string;
}

interface OutputItem {
  node_id: string;
  node_label: string;
  node_type: string;
  workflow_id: string;
  workflow_name: string;
  field_name: string;
  data: {
    output: string;
  };
  version: number;
  updated_at: string;
}

interface ReceiveOutputPayload {
  company_uuid: string;
  company_name?: string;
  outputs: OutputItem[];
  synced_at: string;
}

interface ErrorDetails {
  code: string;
  message: string;
  field: string | null;
  received: unknown;
}

interface ErrorResponse {
  success: false;
  error: string;
  details: ErrorDetails;
}

// Helper function to create structured error responses
function createErrorResponse(
  error: string,
  code: string,
  message: string,
  field?: string,
  received?: unknown
): ErrorResponse {
  return {
    success: false,
    error,
    details: {
      code,
      message,
      field: field || null,
      received: received !== undefined ? received : null,
    },
  };
}

function maskSecret(secret: string): string {
  if (secret.length <= 8) return '***';
  return `${secret.slice(0, 4)}...${secret.slice(-4)}`;
}

// Simple hash function for secret verification (not cryptographic, just for debugging)
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

// Generate a secure random password
function generateTempPassword(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < 24; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  let action = 'unknown';
  let requestData: Record<string, unknown> = {};
  let callingPlatform: 'abicore' | 'abivc' | null = null;

  try {
    // Check for AbiCore secret first, then fall back to AbiVC
    // AbiCore sends x-platform-secret header (validated against ABICORE_API_SECRET)
    // AbiVC sends x-platform-secret header (validated against ABIFOUND_API_SECRET)
    // Legacy support: x-abicore-secret header (validated against ABICORE_API_SECRET)
    const abicoreSecretHeader = req.headers.get('x-abicore-secret');
    const platformSecret = req.headers.get('x-platform-secret') || req.headers.get('x-api-secret');
    
    const expectedAbicoreSecret = Deno.env.get('ABICORE_API_SECRET');
    const expectedAbifoundSecret = Deno.env.get('ABIFOUND_API_SECRET');

    // Determine which platform is calling based on headers and secret validation
    // Priority 1: Legacy x-abicore-secret header → check ABICORE_API_SECRET
    if (abicoreSecretHeader && expectedAbicoreSecret && abicoreSecretHeader === expectedAbicoreSecret) {
      callingPlatform = 'abicore';
    }
    // Priority 2: x-platform-secret → check ABICORE_API_SECRET first (for AbiCore)
    else if (platformSecret && expectedAbicoreSecret && platformSecret === expectedAbicoreSecret) {
      callingPlatform = 'abicore';
    }
    // Priority 3: x-platform-secret → check ABIFOUND_API_SECRET (for AbiVC)
    else if (platformSecret && expectedAbifoundSecret && platformSecret === expectedAbifoundSecret) {
      callingPlatform = 'abivc';
    }

    // Debug info for troubleshooting
    const debugInfo = {
      has_abicore_secret_header: !!abicoreSecretHeader,
      has_platform_secret: !!platformSecret,
      abicore_configured: !!expectedAbicoreSecret,
      abifound_configured: !!expectedAbifoundSecret,
      calling_platform: callingPlatform,
    };

    if (!callingPlatform) {
      // Determine specific auth error
      let errorMessage: string;
      let detailedMessage: string;

      if (!expectedAbifoundSecret && !expectedAbicoreSecret) {
        errorMessage = 'API secrets not configured';
        detailedMessage = 'Neither ABIFOUND_API_SECRET nor ABICORE_API_SECRET environment variables are set on the server';
      } else if (!abicoreSecretHeader && !platformSecret) {
        errorMessage = 'Missing authentication header';
        detailedMessage = 'The x-platform-secret or x-abicore-secret header was not provided in the request';
      } else {
        errorMessage = 'Invalid platform secret';
        detailedMessage = 'The provided secret does not match any expected value';
      }

      // Log failed auth attempt with debug info
      await supabase.from('platform_sync_log').insert({
        direction: 'inbound',
        action: 'auth_failed',
        status: 'error',
        request_data: debugInfo,
        error_message: errorMessage,
      });

      const errorResponse = createErrorResponse(
        errorMessage,
        'AUTH_ERROR',
        detailedMessage,
        'authorization',
        null
      );

      return new Response(
        JSON.stringify(errorResponse),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Parse request body
    const body: RequestBody = await req.json();
    action = body.action || 'unknown';
    requestData = (body.payload as unknown as Record<string, unknown>) || body.data || {};

    let responseData: Record<string, unknown> = {};

    // Handle actions
    switch (action) {
      case 'health':
        responseData = {
          status: 'healthy',
          platform: callingPlatform,
          timestamp: new Date().toISOString(),
        };
        break;

      case 'ping':
        responseData = {
          pong: true,
          received_at: new Date().toISOString(),
        };
        break;

      case 'verify-secret': {
        // Return hash information to verify the secret is correctly configured
        const secretToCheck = callingPlatform === 'abicore' ? expectedAbicoreSecret : expectedAbifoundSecret;
        const providedToCheck = callingPlatform === 'abicore' ? (abicoreSecretHeader || platformSecret) : platformSecret;
        
        const secretHash = secretToCheck ? simpleHash(secretToCheck) : 'NONE';
        const providedHash = providedToCheck ? simpleHash(providedToCheck) : 'NONE';

        responseData = {
          expected_secret_hash: secretHash,
          provided_secret_hash: providedHash,
          secrets_match: secretHash === providedHash,
          expected_preview: secretToCheck ? maskSecret(secretToCheck) : 'NOT SET',
          provided_preview: providedToCheck ? maskSecret(providedToCheck) : 'NOT PROVIDED',
          expected_length: secretToCheck?.length || 0,
          provided_length: providedToCheck?.length || 0,
          calling_platform: callingPlatform,
        };
        break;
      }

      case 'create_user': {
        const payload = body.payload as CreateUserPayload;
        
        // Validate required fields
        if (!payload?.email) {
          const errorResponse = createErrorResponse(
            'Missing required field: email',
            'VALIDATION_ERROR',
            "The 'email' field is required for user creation",
            'email',
            payload?.email ?? null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!payload?.user_uuid) {
          const errorResponse = createErrorResponse(
            'Missing required field: user_uuid',
            'VALIDATION_ERROR',
            "The 'user_uuid' field is required - this UUID becomes the company's primary identifier",
            'user_uuid',
            payload?.user_uuid ?? null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!payload?.source) {
          const errorResponse = createErrorResponse(
            'Missing required field: source',
            'VALIDATION_ERROR',
            "The 'source' field is required to identify the origin platform",
            'source',
            payload?.source ?? null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!payload?.created_at) {
          const errorResponse = createErrorResponse(
            'Missing required field: created_at',
            'VALIDATION_ERROR',
            "The 'created_at' field is required with the original creation timestamp",
            'created_at',
            payload?.created_at ?? null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Normalize email to lowercase for case-insensitive matching
        const normalizedEmail = payload.email?.toLowerCase();
        console.log('Processing create_user request:', { email: normalizedEmail, user_uuid: payload.user_uuid });

        // UNIFIED UUID ARCHITECTURE: user_uuid from AbiVC becomes the COMPANY's primary id
        // Check if a company already exists with this UUID as its id
        const { data: existingCompany } = await supabase
          .from('companies')
          .select('id, name')
          .eq('id', payload.user_uuid)
          .maybeSingle();

        let companyId: string;

        if (existingCompany) {
          console.log('Company already exists with id:', existingCompany.id);
          companyId = existingCompany.id;
        } else {
          // Create new company using the AbiVC UUID as the primary id
          const companyName = payload.company_name || `Company for ${normalizedEmail}`;
          const { data: newCompany, error: companyError } = await supabase
            .from('companies')
            .insert({
              id: payload.user_uuid, // USE THE UUID DIRECTLY AS PRIMARY KEY
              name: companyName,
              website: payload.website || null,
              source: payload.source,
            })
            .select('id')
            .single();

          if (companyError) {
            console.error('Error creating company:', companyError);
            const errorResponse = createErrorResponse(
              'Company creation failed',
              'COMPANY_CREATION_FAILED',
              `Failed to create company: ${companyError.message}`,
              'company_name',
              payload.company_name
            );
            return new Response(
              JSON.stringify(errorResponse),
              { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          companyId = newCompany.id;
          console.log('Created new company with unified UUID:', companyId);
        }

        // Check if user already exists by email
        const { data: existingByEmail } = await supabase
          .from('profiles')
          .select('user_id, email, company_id')
          .eq('email', normalizedEmail)
          .maybeSingle();

        if (existingByEmail) {
          console.log('User already exists by email:', existingByEmail.user_id);
          
          // Link user to company if not already linked
          if (!existingByEmail.company_id) {
            await supabase
              .from('profiles')
              .update({ 
                company_id: companyId,
                company_role: 'owner',
              })
              .eq('user_id', existingByEmail.user_id);
            console.log('Linked existing user to company');
          }

          // Store intake_submissions even for existing users
          const intakeSubmissions = payload.intake_submissions || [];
          if (intakeSubmissions.length > 0) {
            console.log(`Processing ${intakeSubmissions.length} intake submissions for existing user`);
            for (const submission of intakeSubmissions) {
              const fieldLabel = submission.field_label || '';
              const stageName = submission.stage_name || '';
              const { data: existingField } = await supabase
                .from('user_external_data')
                .select('id')
                .eq('company_id', companyId)
                .eq('source', 'abivc')
                .eq('data_type', 'intake_submission')
                .eq('field_label', fieldLabel)
                .eq('stage_name', stageName)
                .maybeSingle();

              if (existingField) {
                await supabase
                  .from('user_external_data')
                  .update({ field_value: submission.response_value || null, synced_at: new Date().toISOString() })
                  .eq('id', existingField.id);
              } else {
                await supabase
                  .from('user_external_data')
                  .insert({
                    user_id: existingByEmail.user_id,
                    company_id: companyId,
                    source: 'abivc',
                    data_type: 'intake_submission',
                    field_label: fieldLabel || null,
                    field_value: submission.response_value || null,
                    stage_name: stageName || null,
                    external_id: companyId,
                    synced_at: new Date().toISOString(),
                  });
              }
            }
          }
          
          responseData = {
            success: true,
            data: {
              id: existingByEmail.user_id,
              company_id: companyId,
              message: 'User already exists, linked to company',
              existing: true,
              intake_submissions_stored: intakeSubmissions.length,
            },
          };
          break;
        }

        // Create new auth user with temporary password
        const tempPassword = generateTempPassword();
        const fullName = [payload.first_name, payload.last_name].filter(Boolean).join(' ') || null;

        console.log('Creating new auth user for:', normalizedEmail);

        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
          email: normalizedEmail,
          password: tempPassword,
          email_confirm: true, // Auto-confirm email
          user_metadata: {
            full_name: fullName,
            source: payload.source,
          },
        });

        if (authError) {
          console.error('Error creating auth user:', authError);
          const errorResponse = createErrorResponse(
            'User creation failed',
            'USER_CREATION_FAILED',
            `Failed to create authentication user: ${authError.message}`,
            'email',
            normalizedEmail
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const userId = authData.user.id;
        console.log('Auth user created:', userId);

        // Update the profile with company linkage
        // (profile is created by handle_new_user trigger)
        const { error: profileError } = await supabase
          .from('profiles')
          .update({
            company_id: companyId,
            company_role: 'owner', // First user in company is owner
            company_name: payload.company_name || null,
            website: payload.website || null,
            source: payload.source,
            full_name: fullName,
          })
          .eq('user_id', userId);

        if (profileError) {
          console.error('Error updating profile:', profileError);
          // Don't throw - user was created, profile update is secondary
        }

        // Send intro email with account setup link
        try {
          // Fetch configurable email settings
          const { data: emailSettings } = await supabase
            .from('app_settings')
            .select('key, value')
            .in('key', ['intro_email_subject', 'intro_email_body']);

          const settingsMap: Record<string, string> = {};
          emailSettings?.forEach((s: { key: string; value: string | null }) => {
            if (s.value) settingsMap[s.key] = s.value;
          });

          const emailSubject = settingsMap.intro_email_subject || 'Welcome — Set Up Your Account';
          const emailBody = settingsMap.intro_email_body || 'You have been invited to join the platform. Click the button below to set up your account and get started.';

          const origin = Deno.env.get('SITE_URL') || 'https://friendly-fam-portal.lovable.app';

          // Generate recovery link for account setup
          const { data: linkData, error: linkError } = await supabase.auth.admin.generateLink({
            type: 'recovery',
            email: normalizedEmail,
            options: {
              redirectTo: `${origin}/reset-password`,
            },
          });

          if (linkError) {
            console.error('Error generating setup link:', linkError);
          } else {
            const setupLink = linkData.properties.action_link;

            // Send via Resend
            const resendApiKey = Deno.env.get('RESEND_API_KEY');
            if (resendApiKey) {
              const resendResponse = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${resendApiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  from: 'noreply@dashboard.abifound.com',
                  to: [normalizedEmail],
                  subject: emailSubject,
                  html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5;">
  <div style="max-width: 560px; margin: 0 auto; padding: 40px 20px;">
    <div style="background-color: white; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
      <h1 style="color: #18181b; font-size: 24px; font-weight: 600; margin: 0 0 24px 0;">${emailSubject}</h1>
      <p style="color: #52525b; font-size: 16px; line-height: 24px; margin: 0 0 24px 0;">${emailBody}</p>
      <a href="${setupLink}" style="display: inline-block; background-color: #18181b; color: white; text-decoration: none; font-size: 16px; font-weight: 500; padding: 12px 24px; border-radius: 6px; margin: 0 0 24px 0;">Set Up Your Account</a>
      <p style="color: #71717a; font-size: 14px; line-height: 20px; margin: 0;">This link will expire in 1 hour.</p>
    </div>
  </div>
</body>
</html>`,
                }),
              });

              if (!resendResponse.ok) {
                const err = await resendResponse.text();
                console.error('Error sending intro email:', err);
              } else {
                console.log('Intro email sent to:', normalizedEmail);
              }
            } else {
              console.warn('RESEND_API_KEY not configured, skipping intro email');
            }
          }
        } catch (emailErr) {
          console.error('Error in intro email flow:', emailErr);
          // Don't throw - user was created, email is secondary
        }

        // Store intake_submissions if provided (same logic as sync_company)
        const intakeSubmissions = payload.intake_submissions || [];
        if (intakeSubmissions.length > 0) {
          console.log(`Processing ${intakeSubmissions.length} intake submissions during create_user`);
          
          let insertedCount = 0;
          for (const submission of intakeSubmissions) {
            const fieldLabel = submission.field_label || '';
            const stageName = submission.stage_name || '';

            const recordData = {
              user_id: userId,
              company_id: companyId,
              source: 'abivc',
              data_type: 'intake_submission',
              field_label: fieldLabel || null,
              field_value: submission.response_value || null,
              stage_name: stageName || null,
              external_id: companyId,
              synced_at: new Date().toISOString(),
            };

            const { error: insertError } = await supabase
              .from('user_external_data')
              .insert(recordData);

            if (insertError) {
              console.error(`Error inserting intake field ${fieldLabel}:`, insertError);
            } else {
              insertedCount++;
            }
          }
          console.log(`Stored ${insertedCount} intake submissions during create_user`);
        }

        console.log('User creation complete:', userId, 'linked to company:', companyId);

        responseData = {
          success: true,
          data: {
            id: userId,
            company_id: companyId,
            message: 'User and company created successfully',
            intake_submissions_stored: intakeSubmissions.length,
          },
        };
        break;
      }

      case 'sync_company': {
        const payload = body.payload as unknown as SyncCompanyPayload;
        
        // Validate required fields
        if (!payload?.company_uuid) {
          const errorResponse = createErrorResponse(
            'Missing required field: company_uuid',
            'VALIDATION_ERROR',
            "The 'company_uuid' field is required to identify the company",
            'company_uuid',
            payload?.company_uuid ?? null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!payload?.company_data) {
          const errorResponse = createErrorResponse(
            'Missing required field: company_data',
            'VALIDATION_ERROR',
            "The 'company_data' field is required with the company information",
            'company_data',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Processing sync_company request:', { company_uuid: payload.company_uuid });

        // UNIFIED UUID ARCHITECTURE: Look up by companies.id directly
        const { data: existingCompany, error: companyFetchError } = await supabase
          .from('companies')
          .select('id, name')
          .eq('id', payload.company_uuid)
          .maybeSingle();

        if (companyFetchError) {
          console.error('Error fetching company:', companyFetchError);
          const errorResponse = createErrorResponse(
            'Database error',
            'DATABASE_ERROR',
            `Failed to fetch company: ${companyFetchError.message}`,
            'company_uuid',
            payload.company_uuid
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        if (!existingCompany) {
          console.log('Company not found for id:', payload.company_uuid);
          const errorResponse = createErrorResponse(
            'Company not found',
            'NOT_FOUND',
            `No company found with id: ${payload.company_uuid}. Company must be created first via create_user action.`,
            'company_uuid',
            payload.company_uuid
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Found company:', existingCompany.id);

        // Build update object with company data
        const companyUpdateData: Record<string, unknown> = {};
        const companyData = payload.company_data;

        if (companyData.name) companyUpdateData.name = companyData.name;
        if (companyData.industry) companyUpdateData.industry = companyData.industry;
        if (companyData.website) companyUpdateData.website = companyData.website;

        // Update the company
        if (Object.keys(companyUpdateData).length > 0) {
          const { error: updateError } = await supabase
            .from('companies')
            .update(companyUpdateData)
            .eq('id', existingCompany.id);

          if (updateError) {
            console.error('Error updating company:', updateError);
            const errorResponse = createErrorResponse(
              'Database error',
              'DATABASE_ERROR',
              `Failed to update company: ${updateError.message}`,
              undefined,
              undefined
            );
            return new Response(
              JSON.stringify(errorResponse),
              { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        }

        // Get users in this company for storing intake submissions
        const { data: companyUsers } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('company_id', existingCompany.id);

        const primaryUserId = companyUsers?.[0]?.user_id;

        // Store intake_submissions in user_external_data table using field-level upserts
        // This handles dynamic fields from AbiVC - new fields are added, existing fields are overwritten
        const intakeSubmissions = companyData.intake_submissions || [];
        if (intakeSubmissions.length > 0 && primaryUserId) {
          console.log(`Processing ${intakeSubmissions.length} intake submissions with field-level upserts`);
          
          let upsertedCount = 0;
          let insertedCount = 0;
          let updatedCount = 0;
          
          for (const submission of intakeSubmissions as IntakeSubmission[]) {
            const fieldLabel = submission.field_label || '';
            const stageName = submission.stage_name || '';
            
            // Check if this specific field already exists for this company
            const { data: existingField } = await supabase
              .from('user_external_data')
              .select('id')
              .eq('company_id', existingCompany.id)
              .eq('source', 'abivc')
              .eq('data_type', 'intake_submission')
              .eq('field_label', fieldLabel)
              .eq('stage_name', stageName)
              .maybeSingle();

            const recordData = {
              user_id: primaryUserId,
              company_id: existingCompany.id,
              source: 'abivc',
              data_type: 'intake_submission',
              field_label: fieldLabel || null,
              field_value: submission.response_value || null,
              stage_name: stageName || null,
              external_id: existingCompany.id,
              synced_at: new Date().toISOString(),
            };

            if (existingField) {
              // Update existing field - overwrites value with new data
              const { error: updateError } = await supabase
                .from('user_external_data')
                .update({
                  field_value: recordData.field_value,
                  synced_at: recordData.synced_at,
                })
                .eq('id', existingField.id);

              if (updateError) {
                console.error(`Error updating field ${fieldLabel}:`, updateError);
              } else {
                updatedCount++;
              }
            } else {
              // Insert new field - dynamically adds any new fields from AbiVC
              const { error: insertError } = await supabase
                .from('user_external_data')
                .insert(recordData);

              if (insertError) {
                console.error(`Error inserting field ${fieldLabel}:`, insertError);
              } else {
                insertedCount++;
              }
            }
            upsertedCount++;
          }
          
          console.log(`Successfully processed ${upsertedCount} intake submissions (${insertedCount} inserted, ${updatedCount} updated)`);
        }

        console.log('Company updated successfully');

        // AUTO-CREATE ABIVC SHARE TOKENS
        // Generate tokens for dashboard, report, and deck
        const sharePageTypes = ['dashboard', 'report', 'deck'] as const;
        const shareUrls: Record<string, string> = {};
        let tokensCreated = 0;

        for (const pageType of sharePageTypes) {
          // Check if token already exists for this page type
          const { data: existingToken } = await supabase
            .from('share_links')
            .select('token')
            .eq('company_id', existingCompany.id)
            .eq('source', 'abivc')
            .eq('page_type', pageType)
            .maybeSingle();

          if (existingToken) {
            shareUrls[pageType] = `https://dashboard.abifound.com/view/${pageType}?token=${existingToken.token}`;
            console.log(`Token already exists for ${pageType}`);
          } else {
            // Generate new token (16 chars, similar to generateToken in sync-abivc-tokens)
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
            let newToken = '';
            for (let i = 0; i < 16; i++) {
              newToken += chars.charAt(Math.floor(Math.random() * chars.length));
            }

            // Get primary user for created_by field
            const createdBy = primaryUserId || existingCompany.id;

            const { error: tokenError } = await supabase
              .from('share_links')
              .insert({
                company_id: existingCompany.id,
                created_by: createdBy,
                token: newToken,
                page_type: pageType,
                name: `AbiVC ${pageType} Link`,
                source: 'abivc',
                is_active: true,
              });

            if (tokenError) {
              console.error(`Error creating ${pageType} token:`, tokenError);
            } else {
              shareUrls[pageType] = `https://dashboard.abifound.com/view/${pageType}?token=${newToken}`;
              tokensCreated++;
              console.log(`Created new token for ${pageType}`);
            }
          }
        }

        console.log(`Share tokens processed: ${tokensCreated} created, ${sharePageTypes.length - tokensCreated} already existed`);

        responseData = {
          success: true,
          message: 'Company synced successfully',
          received_at: new Date().toISOString(),
          data: {
            company_id: existingCompany.id,
            fields_updated: Object.keys(companyUpdateData),
            intake_submissions_stored: intakeSubmissions.length,
          },
          share_urls: shareUrls,
          tokens_created: tokensCreated,
        };
        break;
      }

      case 'receive_output': {
        // Validate this is from AbiCore
        if (callingPlatform !== 'abicore') {
          const errorResponse = createErrorResponse(
            'Unauthorized',
            'AUTH_ERROR',
            'This action requires AbiCore authentication via x-abicore-secret header',
            'x-abicore-secret',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // AbiCore sends data at the top level, not nested in payload
        const companyUuid = body.company_uuid || (body.payload as ReceiveOutputPayload)?.company_uuid;
        const outputs = body.outputs || (body.payload as ReceiveOutputPayload)?.outputs;
        const syncedAt = body.synced_at || (body.payload as ReceiveOutputPayload)?.synced_at;

        // Validate required fields
        if (!companyUuid) {
          const errorResponse = createErrorResponse(
            'Missing required field: company_uuid',
            'VALIDATION_ERROR',
            "The 'company_uuid' field is required to identify the company",
            'company_uuid',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!outputs || !Array.isArray(outputs)) {
          const errorResponse = createErrorResponse(
            'Missing required field: outputs',
            'VALIDATION_ERROR',
            "The 'outputs' field must be an array of output items",
            'outputs',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Processing receive_output request:', { company_uuid: companyUuid, outputs_count: outputs.length });

        // UNIFIED UUID ARCHITECTURE: Look up by companies.id directly
        const { data: company, error: companyError } = await supabase
          .from('companies')
          .select('id')
          .eq('id', companyUuid)
          .maybeSingle();

        if (companyError) {
          console.error('Error fetching company:', companyError);
          const errorResponse = createErrorResponse(
            'Database error',
            'DATABASE_ERROR',
            `Failed to fetch company: ${companyError.message}`,
            'company_uuid',
            companyUuid
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        if (!company) {
          console.log('Company not found for company_uuid:', companyUuid);
          const errorResponse = createErrorResponse(
            'Company not found',
            'NOT_FOUND',
            `No company found with id: ${companyUuid}. Company must be created first.`,
            'company_uuid',
            companyUuid
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Get primary user in this company for user_id reference
        const { data: companyUsers } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('company_id', company.id)
          .limit(1);

        const primaryUserId = companyUsers?.[0]?.user_id;

        if (!primaryUserId) {
          console.log('No users found in company:', company.id);
          const errorResponse = createErrorResponse(
            'No users in company',
            'NOT_FOUND',
            `Company ${companyUuid} exists but has no users. Cannot store outputs.`,
            'company_uuid',
            companyUuid
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Found company for output sync:', company.id);

        let receivedCount = 0;
        let skippedCount = 0;

        // Process each output
        for (const output of outputs) {
          if (!output.node_id) {
            console.warn('Skipping output without node_id');
            skippedCount++;
            continue;
          }

          // Check if record exists with this node_id for this company
          const { data: existing, error: existingError } = await supabase
            .from('user_external_data')
            .select('id, version')
            .eq('company_id', company.id)
            .eq('source', 'abicore')
            .eq('external_id', output.node_id)
            .maybeSingle();

          if (existingError) {
            console.error('Error checking existing output:', existingError);
            skippedCount++;
            continue;
          }

          const recordData = {
            user_id: primaryUserId,
            company_id: company.id,
            source: 'abicore',
            data_type: 'workflow_output',
            field_label: output.node_label || output.field_name || 'Unknown',
            field_value: {
              output: output.data?.output,
              node_type: output.node_type,
              field_name: output.field_name,
              workflow_id: output.workflow_id,
              workflow_name: output.workflow_name,
              updated_at: output.updated_at,
            },
            stage_name: output.workflow_name || null,
            external_id: output.node_id,
            version: output.version || 1,
            synced_at: syncedAt || new Date().toISOString(),
          };

          if (existing) {
            // Only update if version is newer
            if ((output.version || 1) > (existing.version || 0)) {
              const { error: updateError } = await supabase
                .from('user_external_data')
                .update(recordData)
                .eq('id', existing.id);

              if (updateError) {
                console.error('Error updating output:', updateError);
                skippedCount++;
              } else {
                console.log(`Updated output: ${output.node_label} (v${output.version})`);
                receivedCount++;
              }
            } else {
              console.log(`Skipped output (same or older version): ${output.node_label}`);
              skippedCount++;
            }
          } else {
            // Insert new record
            const { error: insertError } = await supabase
              .from('user_external_data')
              .insert(recordData);

            if (insertError) {
              console.error('Error inserting output:', insertError);
              skippedCount++;
            } else {
              console.log(`Inserted output: ${output.node_label} (v${output.version})`);
              receivedCount++;
            }
          }
        }

        console.log(`Output sync complete: ${receivedCount} received, ${skippedCount} skipped`);

        responseData = {
          success: true,
          message: 'Outputs received',
          received_count: receivedCount,
          skipped_count: skippedCount,
          total_processed: outputs.length,
        };
        break;
      }

      case 'receive_message': {
        // Validate this is from AbiVC
        if (callingPlatform !== 'abivc') {
          const errorResponse = createErrorResponse(
            'Unauthorized',
            'AUTH_ERROR',
            'This action requires AbiVC authentication via x-platform-secret header',
            'x-platform-secret',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const msgPayload = body.payload as ReceiveMessagePayload;
        
        // Validate required fields
        if (!msgPayload?.company_uuid) {
          const errorResponse = createErrorResponse(
            'Missing required field: company_uuid',
            'VALIDATION_ERROR',
            "The 'company_uuid' field is required to route the message",
            'company_uuid',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!msgPayload?.content) {
          const errorResponse = createErrorResponse(
            'Missing required field: content',
            'VALIDATION_ERROR',
            "The 'content' field is required for the message body",
            'content',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Processing receive_message:', { 
          company_uuid: msgPayload.company_uuid, 
          channel_uuid: msgPayload.channel_uuid,
          organization_name: msgPayload.organization_name,
          sender_name: msgPayload.sender_name
        });

        // Store/update organization name and logo in lookup table if provided
        if (msgPayload.source_organization_id && (msgPayload.organization_name || msgPayload.organization_logo_url)) {
          const upsertData: Record<string, unknown> = {
            external_id: msgPayload.source_organization_id,
            source: 'abivc',
            updated_at: new Date().toISOString(),
          };
          if (msgPayload.organization_name) {
            upsertData.name = msgPayload.organization_name;
          }
          if (msgPayload.organization_logo_url) {
            upsertData.logo_url = msgPayload.organization_logo_url;
          }
          
          const { error: orgUpsertError } = await supabase
            .from('external_organizations')
            .upsert(upsertData, { onConflict: 'external_id' });
          
          if (orgUpsertError) {
            console.error('Error upserting external organization:', orgUpsertError);
            // Non-fatal, continue processing
          } else {
            console.log('Stored/updated external organization:', msgPayload.organization_name, 'logo:', !!msgPayload.organization_logo_url);
          }
        }

        // UNIFIED UUID ARCHITECTURE: Look up by companies.id directly
        const { data: company, error: companyLookupError } = await supabase
          .from('companies')
          .select('id')
          .eq('id', msgPayload.company_uuid)
          .maybeSingle();

        if (companyLookupError) {
          console.error('Error looking up company:', companyLookupError);
          const errorResponse = createErrorResponse(
            'Database error',
            'DATABASE_ERROR',
            `Failed to lookup company: ${companyLookupError.message}`,
            'company_uuid',
            msgPayload.company_uuid
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        let companyId: string | null = company?.id || null;
        let targetUserIds: string[] = [];

        if (companyId) {
          // Get all users in this company
          const { data: companyUsers } = await supabase
            .from('profiles')
            .select('user_id')
            .eq('company_id', companyId);

          targetUserIds = companyUsers?.map(u => u.user_id) || [];
        }

        // Fallback: try recipient_email if no company found or no users
        if (targetUserIds.length === 0 && msgPayload.recipient_email) {
          const { data: emailProfile } = await supabase
            .from('profiles')
            .select('user_id')
            .eq('email', msgPayload.recipient_email)
            .maybeSingle();
          
          if (emailProfile) {
            targetUserIds = [emailProfile.user_id];
          }
        }

        if (targetUserIds.length === 0) {
          console.log('No users found for company_uuid:', msgPayload.company_uuid);
          const errorResponse = createErrorResponse(
            'Users not found',
            'NOT_FOUND',
            `No users found for company_uuid: ${msgPayload.company_uuid}`,
            'company_uuid',
            msgPayload.company_uuid
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Found target users:', targetUserIds);

        const primaryUserId = targetUserIds[0];
        let conversationId: string;

        // Check for existing conversation with this channel_uuid
        if (msgPayload.channel_uuid) {
          const { data: existingConv } = await supabase
            .from('conversations')
            .select('id')
            .eq('external_channel_id', msgPayload.channel_uuid)
            .eq('external_source', 'abivc')
            .maybeSingle();

          if (existingConv) {
            conversationId = existingConv.id;
            
            // Ensure all company users are participants
            for (const userId of targetUserIds) {
              const { data: existingParticipant } = await supabase
                .from('conversation_participants')
                .select('id')
                .eq('conversation_id', conversationId)
                .eq('user_id', userId)
                .maybeSingle();

              if (!existingParticipant) {
                await supabase
                  .from('conversation_participants')
                  .insert({
                    conversation_id: conversationId,
                    user_id: userId,
                  });
              }
            }
          } else {
            // Create new external conversation
            // Determine the display name: prefer organization_name, then sender_name, then default
            const displayName = msgPayload.organization_name || 
              (msgPayload.sender_name && msgPayload.sender_name !== 'Unknown User' ? msgPayload.sender_name : null) || 
              'AbiVC Investor';
            
            const { data: newConv, error: convError } = await supabase
              .from('conversations')
              .insert({
                type: 'external',
                external_source: 'abivc',
                external_channel_id: msgPayload.channel_uuid,
                external_organization_id: msgPayload.source_organization_id || null,
                title: displayName,
              })
              .select()
              .single();

            if (convError) {
              console.error('Error creating conversation:', convError);
              const errorResponse = createErrorResponse(
                'Failed to create conversation',
                'DATABASE_ERROR',
                `Could not create conversation: ${convError.message}`,
                undefined,
                undefined
              );
              return new Response(
                JSON.stringify(errorResponse),
                { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }

            conversationId = newConv.id;
            console.log('Created new conversation:', conversationId);

            // Add all company users as participants
            for (const userId of targetUserIds) {
              await supabase
                .from('conversation_participants')
                .insert({
                  conversation_id: conversationId,
                  user_id: userId,
                });
            }
          }
        } else {
          // No channel_uuid - find or create a default external conversation for this company
          const { data: existingDefaultConv } = await supabase
            .from('conversations')
            .select('id')
            .eq('type', 'external')
            .eq('external_source', 'abivc')
            .is('external_channel_id', null);

          // Check if primary user is participant
          let defaultConvId: string | null = null;
          if (existingDefaultConv && existingDefaultConv.length > 0) {
            for (const conv of existingDefaultConv) {
              const { data: participant } = await supabase
                .from('conversation_participants')
                .select('id')
                .eq('conversation_id', conv.id)
                .eq('user_id', primaryUserId)
                .maybeSingle();
              
              if (participant) {
                defaultConvId = conv.id;
                break;
              }
            }
          }

          if (defaultConvId) {
            conversationId = defaultConvId;
            
            // Ensure all company users are participants
            for (const userId of targetUserIds) {
              const { data: existingParticipant } = await supabase
                .from('conversation_participants')
                .select('id')
                .eq('conversation_id', conversationId)
                .eq('user_id', userId)
                .maybeSingle();

              if (!existingParticipant) {
                await supabase
                  .from('conversation_participants')
                  .insert({
                    conversation_id: conversationId,
                    user_id: userId,
                  });
              }
            }
          } else {
            // Create a default external conversation
            // Determine the display name: prefer organization_name, then sender_name, then default
            const defaultDisplayName = msgPayload.organization_name || 
              (msgPayload.sender_name && msgPayload.sender_name !== 'Unknown User' ? msgPayload.sender_name : null) || 
              'AbiVC Investor';
            
            const { data: newDefaultConv, error: defaultConvError } = await supabase
              .from('conversations')
              .insert({
                type: 'external',
                external_source: 'abivc',
                external_organization_id: msgPayload.source_organization_id || null,
                title: defaultDisplayName,
              })
              .select()
              .single();

            if (defaultConvError) {
              console.error('Error creating default conversation:', defaultConvError);
              const errorResponse = createErrorResponse(
                'Failed to create conversation',
                'DATABASE_ERROR',
                `Could not create conversation: ${defaultConvError.message}`,
                undefined,
                undefined
              );
              return new Response(
                JSON.stringify(errorResponse),
                { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }

            conversationId = newDefaultConv.id;

            // Add all company users as participants
            for (const userId of targetUserIds) {
              await supabase
                .from('conversation_participants')
                .insert({
                  conversation_id: conversationId,
                  user_id: userId,
                });
            }
          }
        }

        // Insert the message
        const { data: insertedMessage, error: msgError } = await supabase
          .from('messages')
          .insert({
            conversation_id: conversationId,
            content: msgPayload.content,
            html_content: msgPayload.html_content || null,
            subject: msgPayload.subject || null,
            message_type: msgPayload.message_type || null,
            is_external: true,
            external_sender_name: msgPayload.sender_name || 'AbiVC',
            external_message_id: msgPayload.message_uuid || null,
            sender_id: null, // External messages have no internal sender
            created_at: msgPayload.sent_at || new Date().toISOString(),
          })
          .select('id')
          .single();

        if (msgError) {
          console.error('Error inserting message:', msgError);
          const errorResponse = createErrorResponse(
            'Failed to insert message',
            'DATABASE_ERROR',
            `Could not insert message: ${msgError.message}`,
            undefined,
            undefined
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Update conversation updated_at
        await supabase
          .from('conversations')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', conversationId);

        console.log('Message inserted successfully:', insertedMessage.id);

        // ─── FIRM CHANNEL BRIDGE ─────────────────────────────────────────
        // Also write to firm_channels/firm_messages so the new Slack-style UI receives the message
        if (companyId) {
          try {
            let firmChannelId: string | null = null;

            // 1. Look up existing firm_channel by external_channel_id
            if (msgPayload.channel_uuid) {
              const { data: existingFirmChannel } = await supabase
                .from('firm_channels')
                .select('id')
                .eq('external_channel_id', msgPayload.channel_uuid)
                .maybeSingle();
              
              if (existingFirmChannel) {
                firmChannelId = existingFirmChannel.id;
              }
            }

            // 2. If not found, create a new firm_channel
            if (!firmChannelId) {
              const channelName = msgPayload.organization_name || msgPayload.sender_name || 'AbiVC';
              const { data: newFirmChannel, error: firmChannelError } = await supabase
                .from('firm_channels')
                .insert({
                  organization_id: companyId,
                  company_id: companyId,
                  name: channelName,
                  type: 'founder_dm',
                  external_channel_id: msgPayload.channel_uuid || null,
                  external_company_uuid: msgPayload.company_uuid,
                  participants: targetUserIds,
                  founder_name: msgPayload.recipient_name || null,
                })
                .select('id')
                .single();

              if (firmChannelError) {
                console.error('Error creating firm_channel:', firmChannelError);
              } else {
                firmChannelId = newFirmChannel.id;
                console.log('Created firm_channel:', firmChannelId);
              }
            } else {
              // Ensure existing channel has company_id and external_company_uuid set
              await supabase
                .from('firm_channels')
                .update({
                  company_id: companyId,
                  external_company_uuid: msgPayload.company_uuid,
                })
                .eq('id', firmChannelId);
            }

            if (firmChannelId) {
              // 3. Deduplicate by external_message_id
              if (msgPayload.message_uuid) {
                const { data: existingFirmMsg } = await supabase
                  .from('firm_messages')
                  .select('id')
                  .eq('external_message_id', msgPayload.message_uuid)
                  .maybeSingle();
                
                if (existingFirmMsg) {
                  console.log('Duplicate firm_message detected, skipping:', msgPayload.message_uuid);
                  // Return with existing message's channel
                  responseData = {
                    success: true,
                    message_id: existingFirmMsg.id,
                    channel_id: firmChannelId,
                    received_at: new Date().toISOString(),
                    recipients_count: targetUserIds.length,
                  };
                  break;
                }
              }

              // 4. Insert into firm_messages
              const plainContent = (msgPayload.content || '').replace(/<[^>]*>/g, '');
              const { data: firmMsg, error: firmMsgError } = await supabase
                .from('firm_messages')
                .insert({
                  channel_id: firmChannelId,
                  organization_id: companyId,
                  sender_id: null,
                  sender_name: msgPayload.sender_name || msgPayload.organization_name || 'AbiVC',
                  sender_avatar_url: msgPayload.organization_logo_url || null,
                  content: plainContent,
                  html_content: msgPayload.html_content || null,
                  is_from_founder: false,
                  external_message_id: msgPayload.message_uuid || null,
                  sender_organization_name: msgPayload.organization_name || null,
                  message_type: msgPayload.message_type || null,
                  created_at: msgPayload.sent_at || new Date().toISOString(),
                  read_by: [],
                  metadata: {},
                })
                .select('id')
                .single();

              if (firmMsgError) {
                console.error('Error inserting firm_message:', firmMsgError);
              } else {
                console.log('Inserted firm_message:', firmMsg.id);

                // 5. Update firm_channel preview
                await supabase
                  .from('firm_channels')
                  .update({
                    last_message_at: msgPayload.sent_at || new Date().toISOString(),
                    last_message_preview: plainContent.slice(0, 100),
                  })
                  .eq('id', firmChannelId);

                // Use firm_message/firm_channel IDs in the response
                responseData = {
                  success: true,
                  message_id: firmMsg.id,
                  channel_id: firmChannelId,
                  received_at: new Date().toISOString(),
                  recipients_count: targetUserIds.length,
                };
              }
            }
          } catch (firmErr) {
            console.error('Error in firm channel bridge (non-fatal):', firmErr);
            // Fall through to default responseData below
          }
        }
        // ─── END FIRM CHANNEL BRIDGE ─────────────────────────────────────

        // Auto-create relationships for each target user if organization or sender info is available
        if (msgPayload.organization_name || msgPayload.sender_name) {
          const relationshipName = msgPayload.organization_name || msgPayload.sender_name;
          const relationshipType = msgPayload.organization_name ? 'firm' : 'investor';
          
          for (const userId of targetUserIds) {
            try {
              // Check if relationship already exists (by name match)
              const { data: existingRel } = await supabase
                .from('user_relationships')
                .select('id, avatar_url')
                .eq('user_id', userId)
                .eq('name', relationshipName)
                .maybeSingle();
              
              if (!existingRel) {
                // Create new relationship
                const { error: relError } = await supabase
                  .from('user_relationships')
                  .insert({
                    user_id: userId,
                    name: relationshipName,
                    type: relationshipType,
                    company: msgPayload.organization_name || null,
                    avatar_url: msgPayload.organization_logo_url || null,
                    notes: 'Added automatically from AbiVC message',
                  });
                
                if (relError) {
                  console.error(`Error creating relationship for user ${userId}:`, relError);
                } else {
                  console.log(`Auto-created relationship for user ${userId}: ${relationshipName}`);
                }
              } else if (msgPayload.organization_logo_url && existingRel.avatar_url !== msgPayload.organization_logo_url) {
                // Update logo if changed
                await supabase
                  .from('user_relationships')
                  .update({ avatar_url: msgPayload.organization_logo_url })
                  .eq('id', existingRel.id);
                console.log(`Updated relationship logo for: ${relationshipName}`);
              }
            } catch (relErr) {
              // Non-fatal: don't let relationship creation failure affect message delivery
              console.error(`Failed to auto-create relationship for user ${userId}:`, relErr);
            }
          }
        }

        // Default responseData (overridden by firm bridge above when successful)
        if (!responseData.success) {
          responseData = {
            success: true,
            message_id: insertedMessage.id,
            channel_id: conversationId,
            received_at: new Date().toISOString(),
            recipients_count: targetUserIds.length,
          };
        }
        break;
      }

      // Handle both AbiVC's 'receive_dd_plan' and legacy 'receive_diligence_plan'
      case 'receive_dd_plan':
      case 'receive_diligence_plan': {
        // Normalize payload - support both new AbiVC format and legacy format
        const rawPayload = body.payload as ReceiveDDPlanPayload | ReceiveDiligencePlanPayload;
        
        // Detect which format we received based on field names
        const isNewFormat = 'organization_name' in rawPayload || 'plan_name' in rawPayload;
        
    let normalizedPayload: {
          company_uuid: string;
          plan_uuid: string;
          pipeline_company_uuid?: string;
          source_organization_id?: string;
          firm_id: string;
          firm_name: string;
          firm_logo_url?: string;
          title: string;
          description?: string;
          due_date?: string;
          progress_percentage?: number;
          items: {
            item_uuid: string;
            title: string;
            description?: string;
            category?: string;
            required?: boolean;
            severity?: string;
            completed?: boolean;
            due_date?: string;
            sort_order?: number;
          }[];
          sent_at?: string;
        };

        if (isNewFormat) {
          const ddPayload = rawPayload as ReceiveDDPlanPayload;
          // source_organization_id is the sending firm's org UUID on AbiVC (e.g. LarklandVC's UUID)
          const sourceOrgId = (rawPayload as any).source_organization_id as string | undefined;
          normalizedPayload = {
            company_uuid: ddPayload.company_uuid,
            plan_uuid: ddPayload.plan_uuid,
            pipeline_company_uuid: ddPayload.pipeline_company_uuid,
            source_organization_id: sourceOrgId,
            // Use source_organization_id or pipeline_company_uuid as firm_id (NOT recipient's company_uuid)
            firm_id: sourceOrgId || ddPayload.pipeline_company_uuid || ddPayload.company_uuid,
            firm_name: ddPayload.organization_name,
            firm_logo_url: ddPayload.organization_logo_url,
            title: ddPayload.plan_name,
            progress_percentage: ddPayload.progress_percentage,
            items: (ddPayload.items || []).map(item => ({
              item_uuid: item.item_uuid,
              title: item.title,
              description: item.description,
              category: item.category,
              required: item.required,
              severity: item.severity,
              completed: item.completed,
              due_date: item.due_date || undefined,
              sort_order: item.sort_order,
            })),
            sent_at: ddPayload.synced_at,
          };
        } else {
          const legacyPayload = rawPayload as ReceiveDiligencePlanPayload;
          normalizedPayload = {
            company_uuid: legacyPayload.company_uuid,
            plan_uuid: legacyPayload.plan_uuid,
            firm_id: legacyPayload.firm_id,
            firm_name: legacyPayload.firm_name,
            firm_logo_url: legacyPayload.firm_logo_url,
            title: legacyPayload.title,
            description: legacyPayload.description,
            due_date: legacyPayload.due_date,
            items: (legacyPayload.items || []).map(item => ({
              item_uuid: item.external_item_id,
              title: item.title,
              description: item.description,
              category: item.category,
              due_date: item.due_date,
              sort_order: item.sort_order,
            })),
            sent_at: legacyPayload.sent_at,
          };
        }
        
        // Validate required fields
        if (!normalizedPayload.company_uuid) {
          const errorResponse = createErrorResponse(
            'Missing required field: company_uuid',
            'VALIDATION_ERROR',
            "The 'company_uuid' field is required to identify the target company",
            'company_uuid',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!normalizedPayload.plan_uuid) {
          const errorResponse = createErrorResponse(
            'Missing required field: plan_uuid',
            'VALIDATION_ERROR',
            "The 'plan_uuid' field is required as the unique identifier for this diligence plan",
            'plan_uuid',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!normalizedPayload.firm_name) {
          const errorResponse = createErrorResponse(
            'Missing required field: organization_name/firm_name',
            'VALIDATION_ERROR',
            "The organization/firm name is required to identify the sending firm",
            'organization_name',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!normalizedPayload.title) {
          const errorResponse = createErrorResponse(
            'Missing required field: plan_name/title',
            'VALIDATION_ERROR',
            "The plan name/title is required for the diligence plan",
            'plan_name',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Processing receive_dd_plan:', { 
          company_uuid: normalizedPayload.company_uuid, 
          plan_uuid: normalizedPayload.plan_uuid,
          firm_name: normalizedPayload.firm_name,
          items_count: normalizedPayload.items?.length || 0,
          format: isNewFormat ? 'abivc' : 'legacy'
        });

        // Verify company exists
        const { data: company, error: companyError } = await supabase
          .from('companies')
          .select('id')
          .eq('id', normalizedPayload.company_uuid)
          .maybeSingle();

        if (companyError || !company) {
          const errorResponse = createErrorResponse(
            'Company not found',
            'COMPANY_NOT_FOUND',
            `No company found with id: ${normalizedPayload.company_uuid}`,
            'company_uuid',
            normalizedPayload.company_uuid
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Upsert diligence plan with new fields
        const { data: plan, error: planError } = await supabase
          .from('diligence_plans')
          .upsert({
            external_plan_id: normalizedPayload.plan_uuid,
            company_id: normalizedPayload.company_uuid,
            pipeline_company_uuid: normalizedPayload.pipeline_company_uuid || null,
            firm_id: normalizedPayload.firm_id,
            firm_name: normalizedPayload.firm_name,
            firm_logo_url: normalizedPayload.firm_logo_url || null,
            title: normalizedPayload.title,
            description: normalizedPayload.description || null,
            due_date: normalizedPayload.due_date || null,
            progress_percentage: normalizedPayload.progress_percentage || 0,
            received_at: normalizedPayload.sent_at || new Date().toISOString(),
            status: 'pending',
          }, {
            onConflict: 'external_plan_id',
          })
          .select('id')
          .single();

        if (planError) {
          console.error('Error upserting diligence plan:', planError);
          const errorResponse = createErrorResponse(
            'Failed to save diligence plan',
            'DATABASE_ERROR',
            planError.message,
            'diligence_plan',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Diligence plan upserted:', plan.id);

        // Upsert diligence items with new fields
        let itemsCreated = 0;
        let itemsUpdated = 0;

        if (normalizedPayload.items && normalizedPayload.items.length > 0) {
          for (const item of normalizedPayload.items) {
            const { data: existingItem } = await supabase
              .from('diligence_items')
              .select('id')
              .eq('plan_id', plan.id)
              .eq('external_item_id', item.item_uuid)
              .maybeSingle();

            // Map completed boolean to status
            let itemStatus: string = 'not_started';
            if (item.completed) {
              itemStatus = 'submitted';
            }

            const itemData = {
              plan_id: plan.id,
              external_item_id: item.item_uuid,
              title: item.title,
              description: item.description || null,
              category: item.category || null,
              required: item.required !== false, // Default to true
              severity: item.severity || 'medium',
              priority: item.severity === 'high' ? 3 : item.severity === 'medium' ? 2 : 1,
              due_date: item.due_date || null,
              sort_order: item.sort_order || 0,
            };

            if (existingItem) {
              await supabase
                .from('diligence_items')
                .update(itemData)
                .eq('id', existingItem.id);
              itemsUpdated++;
            } else {
              await supabase
                .from('diligence_items')
                .insert({
                  ...itemData,
                  status: itemStatus,
                });
              itemsCreated++;
            }
          }
        }

        console.log(`Diligence items processed: ${itemsCreated} created, ${itemsUpdated} updated`);

        // Create notification for company users
        const { data: companyUsers } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('company_id', normalizedPayload.company_uuid);

        if (companyUsers && companyUsers.length > 0) {
          const notifications = companyUsers.map((u) => ({
            user_id: u.user_id,
            title: 'New Diligence Plan Received',
            content: `${normalizedPayload.firm_name} has sent you a diligence plan: ${normalizedPayload.title}`,
            type: 'diligence',
            reference_type: 'diligence_plan',
            reference_id: plan.id,
          }));

          await supabase.from('notifications').insert(notifications);
          console.log(`Notifications created for ${companyUsers.length} users`);

          // ─── AUTO-CREATE RELATIONSHIPS ──────────────────────────────────
          const ddUserIds = companyUsers.map((u) => u.user_id);
          if (normalizedPayload.firm_name) {
            for (const uid of ddUserIds) {
              try {
                const { data: existingRel } = await supabase
                  .from('user_relationships')
                  .select('id, avatar_url')
                  .eq('user_id', uid)
                  .eq('name', normalizedPayload.firm_name)
                  .maybeSingle();

                if (!existingRel) {
                  const { error: relError } = await supabase
                    .from('user_relationships')
                    .insert({
                      user_id: uid,
                      name: normalizedPayload.firm_name,
                      type: 'firm',
                      company: normalizedPayload.firm_name,
                      avatar_url: normalizedPayload.firm_logo_url || null,
                      notes: 'Added automatically from diligence plan',
                    });
                  if (relError) {
                    console.error(`Error creating relationship for user ${uid}:`, relError);
                  } else {
                    console.log(`Auto-created relationship for user ${uid}: ${normalizedPayload.firm_name}`);
                  }
                } else if (normalizedPayload.firm_logo_url && existingRel.avatar_url !== normalizedPayload.firm_logo_url) {
                  await supabase
                    .from('user_relationships')
                    .update({ avatar_url: normalizedPayload.firm_logo_url })
                    .eq('id', existingRel.id);
                  console.log(`Updated relationship logo for: ${normalizedPayload.firm_name}`);
                }
              } catch (relErr) {
                console.error(`Failed to auto-create relationship for user ${uid}:`, relErr);
              }
            }
          }

          // ─── AUTO-CREATE FIRM CHANNEL ───────────────────────────────────
          try {
            const { data: existingChannel } = await supabase
              .from('firm_channels')
              .select('id, participants')
              .eq('organization_id', normalizedPayload.company_uuid)
              .eq('name', normalizedPayload.firm_name)
              .eq('type', 'founder_dm')
              .maybeSingle();

            if (!existingChannel) {
              // Use source_organization_id or pipeline_company_uuid for external_company_uuid
              // NEVER use the recipient's company_uuid — that's the founder's own company
              const externalCompanyUuid = normalizedPayload.source_organization_id 
                || normalizedPayload.pipeline_company_uuid 
                || null;
              const { error: chanError } = await supabase
                .from('firm_channels')
                .insert({
                  organization_id: normalizedPayload.company_uuid,
                  company_id: normalizedPayload.company_uuid,
                  name: normalizedPayload.firm_name,
                  type: 'founder_dm',
                  participants: ddUserIds,
                  external_company_uuid: externalCompanyUuid,
                });
              if (chanError) {
                console.error('Error creating firm_channel from DD plan:', chanError);
              } else {
                console.log(`Auto-created firm_channel for firm: ${normalizedPayload.firm_name}`);
              }
            } else {
              // Ensure all company users are participants
              const currentParticipants: string[] = existingChannel.participants || [];
              const merged = Array.from(new Set([...currentParticipants, ...ddUserIds]));
              if (merged.length > currentParticipants.length) {
                await supabase
                  .from('firm_channels')
                  .update({ participants: merged })
                  .eq('id', existingChannel.id);
                console.log(`Updated firm_channel participants for: ${normalizedPayload.firm_name}`);
              }
            }
          } catch (chanErr) {
            console.error('Error in firm channel auto-creation from DD plan (non-fatal):', chanErr);
          }
          // ─── END AUTO-CREATE ────────────────────────────────────────────
        }

        responseData = {
          success: true,
          plan_id: plan.id,
          message: 'DD plan received successfully',
          items_created: itemsCreated,
          items_updated: itemsUpdated,
        };
        break;
      }

      case 'ssot_sync': {
        // Validate this is from AbiCore
        if (callingPlatform !== 'abicore') {
          const errorResponse = createErrorResponse(
            'Unauthorized',
            'AUTH_ERROR',
            'This action requires AbiCore authentication via x-abicore-secret header',
            'x-abicore-secret',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Extract SSOT sync payload (AbiCore sends at top level)
        const companyUuid = body.company_uuid;
        const syncType = body.sync_type || 'full';
        const schema = body.schema;
        const contextFacts = body.context_facts || [];
        const changedFields = body.changed_fields || [];
        const syncedAt = body.synced_at || new Date().toISOString();

        // Handle both payload formats:
        // 1. Nested format: domains inside body.data
        // 2. Root-level format: domains directly on body (e.g., body.market, body.leadership)
        let data = body.data as Record<string, SSOTDomainData> | undefined;
        
        if (!data && schema?.domains) {
          // Extract domain data from root level using schema domain keys
          const domainKeys = schema.domains.map((d: SSOTSchemaDomain) => d.domain);
          const extractedData: Record<string, SSOTDomainData> = {};
          
          for (const domainKey of domainKeys) {
            const domainData = (body as unknown as Record<string, unknown>)[domainKey];
            if (domainData && typeof domainData === 'object') {
              extractedData[domainKey] = domainData as SSOTDomainData;
            }
          }
          
          if (Object.keys(extractedData).length > 0) {
            data = extractedData;
            console.log(`Extracted ${Object.keys(extractedData).length} domains from root level:`, Object.keys(extractedData));
          }
        }

        // Validate required fields
        if (!companyUuid) {
          const errorResponse = createErrorResponse(
            'Missing required field: company_uuid',
            'VALIDATION_ERROR',
            "The 'company_uuid' field is required to identify the company",
            'company_uuid',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!schema?.version || !schema?.domains) {
          const errorResponse = createErrorResponse(
            'Missing required field: schema',
            'VALIDATION_ERROR',
            "The 'schema' field with 'version' and 'domains' is required",
            'schema',
            schema
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Processing ssot_sync request:', { 
          company_uuid: companyUuid, 
          sync_type: syncType,
          schema_version: schema.version,
          domains_count: schema.domains.length
        });

        // Verify company exists
        const { data: company, error: companyError } = await supabase
          .from('companies')
          .select('id')
          .eq('id', companyUuid)
          .maybeSingle();

        if (companyError) {
          console.error('Error fetching company:', companyError);
          const errorResponse = createErrorResponse(
            'Database error',
            'DATABASE_ERROR',
            `Failed to fetch company: ${companyError.message}`,
            'company_uuid',
            companyUuid
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        if (!company) {
          console.log('Company not found for company_uuid:', companyUuid);
          const errorResponse = createErrorResponse(
            'Company not found',
            'NOT_FOUND',
            `No company found with id: ${companyUuid}. Company must be created first.`,
            'company_uuid',
            companyUuid
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Check if schema version exists, if not store it
        let schemaUpdated = false;
        const { data: existingSchema } = await supabase
          .from('ssot_schema')
          .select('version')
          .eq('version', schema.version)
          .maybeSingle();

        if (!existingSchema) {
          const { error: schemaInsertError } = await supabase
            .from('ssot_schema')
            .insert({
              version: schema.version,
              domains: schema.domains
            });

          if (schemaInsertError) {
            console.error('Error inserting schema:', schemaInsertError);
          } else {
            schemaUpdated = true;
            console.log('New schema version stored:', schema.version);
          }
        }

        let fieldsReceived = 0;
        let fieldsUpdated = 0;
        let fieldsInserted = 0;
        const errors: string[] = [];

        // Process data based on sync_type
        // Fallback: If incremental sync is requested but changed_fields is empty/missing
        // and we have domain data (data), process as a full sync of those domains
        const hasValidChangedFields = changedFields.length > 0 && changedFields.every(f => f.domain && f.level);
        
        if (syncType === 'incremental' && hasValidChangedFields) {
          // Incremental sync: only update changed fields (must have domain and level properties)
          console.log(`Processing incremental sync with ${changedFields.length} changed fields`);
          
          for (const field of changedFields) {
            const recordData = {
              company_id: companyUuid,
              schema_version: schema.version,
              domain: field.domain,
              field_key: field.field_key,
              display_name: field.display_name,
              level: field.level,
              field_type: field.field_type,
              is_scored: field.is_scored,
              value: field.value,
              score: field.score,
              score_reasoning: field.score_reasoning,
              confidence: field.confidence,
              field_version: field.version || 1,
              synced_at: syncedAt,
            };

            const { error: upsertError } = await supabase
              .from('ssot_company_data')
              .upsert(recordData, {
                onConflict: 'company_id,domain,field_key',
              });

            if (upsertError) {
              const errMsg = `Error upserting field ${field.field_key}: ${upsertError.message}`;
              console.error(errMsg);
              errors.push(errMsg);
            } else {
              fieldsReceived++;
            }
          }
        } else if (data) {
          // Full sync (or fallback from incremental with missing changed_fields): process all domains and fields
          const fallbackReason = syncType === 'incremental' ? ' (fallback from incremental - changed_fields empty or invalid)' : '';
          console.log(`Processing full sync with ${Object.keys(data).length} domains${fallbackReason}`);
          console.log('Domain keys:', Object.keys(data));
          
          for (const [domainKey, domainData] of Object.entries(data)) {
            console.log(`Processing domain: ${domainKey}, has fields: ${!!domainData?.fields}, field count: ${domainData?.fields?.length || 0}`);
            
            // Only store domain-level score if it exists and is defined
            if (domainData.domain_score !== undefined && domainData.domain_score !== null) {
              const domainScoreRecord = {
                company_id: companyUuid,
                schema_version: schema.version,
                domain: domainKey,
                field_key: 'domain_score',
                display_name: 'Domain Score',
                level: 'L1',
                field_type: 'number',
                is_scored: true,
                value: domainData.domain_score,
                score: domainData.domain_score,
                score_reasoning: domainData.domain_score_reasoning || null,
                confidence: 100,
                field_version: 1,
                synced_at: syncedAt,
              };

              const { error: domainScoreError } = await supabase
                .from('ssot_company_data')
                .upsert(domainScoreRecord, { onConflict: 'company_id,domain,field_key' });

              if (domainScoreError) {
                const errMsg = `Error upserting domain score for ${domainKey}: ${domainScoreError.message}`;
                console.error(errMsg);
                errors.push(errMsg);
              } else {
                fieldsReceived++;
              }
            }

            // Only store domain description if it exists
            if (domainData.domain_description !== undefined && domainData.domain_description !== null) {
              const domainDescRecord = {
                company_id: companyUuid,
                schema_version: schema.version,
                domain: domainKey,
                field_key: 'domain_description',
                display_name: 'Domain Description',
                level: 'L1',
                field_type: 'text',
                is_scored: false,
                value: domainData.domain_description,
                score: null,
                score_reasoning: null,
                confidence: null,
                field_version: 1,
                synced_at: syncedAt,
              };

              const { error: descError } = await supabase
                .from('ssot_company_data')
                .upsert(domainDescRecord, { onConflict: 'company_id,domain,field_key' });

              if (descError) {
                const errMsg = `Error upserting domain description for ${domainKey}: ${descError.message}`;
                console.error(errMsg);
                errors.push(errMsg);
              } else {
                fieldsReceived++;
              }
            }

            // Only store domain score description if it exists
            if (domainData.domain_score_description !== undefined && domainData.domain_score_description !== null) {
              const domainScoreDescRecord = {
                company_id: companyUuid,
                schema_version: schema.version,
                domain: domainKey,
                field_key: 'domain_score_description',
                display_name: 'Domain Score Description',
                level: 'L1',
                field_type: 'text',
                is_scored: false,
                value: domainData.domain_score_description,
                score: null,
                score_reasoning: null,
                confidence: null,
                field_version: 1,
                synced_at: syncedAt,
              };

              const { error: scoreDescError } = await supabase
                .from('ssot_company_data')
                .upsert(domainScoreDescRecord, { onConflict: 'company_id,domain,field_key' });

              if (scoreDescError) {
                const errMsg = `Error upserting domain score description for ${domainKey}: ${scoreDescError.message}`;
                console.error(errMsg);
                errors.push(errMsg);
              } else {
                fieldsReceived++;
              }
            }

            // Process individual fields - this is the key part
            // Supports hierarchical structure where L2 fields contain nested L3 children
            if (domainData.fields && Array.isArray(domainData.fields)) {
              console.log(`Processing ${domainData.fields.length} fields for domain ${domainKey}`);
              
              for (const field of domainData.fields) {
                const fieldRecord = {
                  company_id: companyUuid,
                  schema_version: schema.version,
                  domain: domainKey,
                  field_key: field.field_key,
                  display_name: field.display_name,
                  level: field.level,
                  field_type: field.field_type,
                  is_scored: field.is_scored,
                  value: field.value,
                  score: field.score,
                  score_reasoning: field.score_reasoning,
                  confidence: field.confidence,
                  field_version: field.version || 1,
                  synced_at: syncedAt,
                  is_primary_score: field.is_primary_score || false,
                  is_primary_description: field.is_primary_description || false,
                };

                const { error: fieldError } = await supabase
                  .from('ssot_company_data')
                  .upsert(fieldRecord, { onConflict: 'company_id,domain,field_key' });

                if (fieldError) {
                  const errMsg = `Error upserting field ${field.field_key} in ${domainKey}: ${fieldError.message}`;
                  console.error(errMsg);
                  errors.push(errMsg);
                } else {
                  fieldsReceived++;
                }

                // Process nested L3 children if present (hierarchical L2/L3 structure)
                if (field.children && Array.isArray(field.children)) {
                  console.log(`Processing ${field.children.length} children for L2 field ${field.field_key}`);
                  
                  for (const child of field.children) {
                    const childRecord = {
                      company_id: companyUuid,
                      schema_version: schema.version,
                      domain: domainKey,
                      field_key: child.field_key,
                      display_name: child.display_name,
                      level: child.level,  // "L3"
                      field_type: child.field_type,
                      is_scored: child.is_scored,
                      value: child.value,
                      score: child.score || null,
                      score_reasoning: child.score_reasoning || null,
                      confidence: child.confidence || null,
                      field_version: child.version || 1,
                      synced_at: syncedAt,
                      is_primary_score: child.is_primary_score || false,
                      is_primary_description: child.is_primary_description || false,
                    };

                    const { error: childError } = await supabase
                      .from('ssot_company_data')
                      .upsert(childRecord, { onConflict: 'company_id,domain,field_key' });

                    if (childError) {
                      const errMsg = `Error upserting child ${child.field_key} in ${domainKey}: ${childError.message}`;
                      console.error(errMsg);
                      errors.push(errMsg);
                    } else {
                      fieldsReceived++;
                    }
                  }
                }
              }
            } else {
              console.log(`No fields array found for domain ${domainKey}`);
            }
          }
        } else {
          console.log('No data to process - data is undefined/empty');
        }

        // Store context facts
        let factsReceived = 0;
        for (const fact of contextFacts) {
          const factRecord = {
            company_id: companyUuid,
            fact_key: fact.fact_key,
            display_name: fact.display_name,
            value: fact.value,
            category: fact.category,
            domains: fact.domains,
            synced_at: syncedAt,
          };

          const { error: factError } = await supabase
            .from('ssot_context_facts')
            .upsert(factRecord, { onConflict: 'company_id,fact_key' });

          if (factError) {
            const errMsg = `Error upserting context fact ${fact.fact_key}: ${factError.message}`;
            console.error(errMsg);
            errors.push(errMsg);
          } else {
            factsReceived++;
          }
        }

        console.log(`SSOT sync complete: ${fieldsReceived} fields, ${factsReceived} facts, schema_updated: ${schemaUpdated}, errors: ${errors.length}`);

        responseData = {
          success: fieldsReceived > 0 || errors.length === 0,
          company_id: companyUuid,
          fields_received: fieldsReceived,
          facts_received: factsReceived,
          schema_updated: schemaUpdated,
          sync_type: syncType,
          errors,
        };
        break;
      }

      case 'schema_sync': {
        // Validate this is from AbiCore
        if (callingPlatform !== 'abicore') {
          const errorResponse = createErrorResponse(
            'Unauthorized',
            'AUTH_ERROR',
            'This action requires AbiCore authentication via x-abicore-secret header',
            'x-abicore-secret',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Extract schema_sync payload
        const schema = body.schema;
        const contextFactDefinitions = body.context_fact_definitions || [];
        const trigger = body.trigger || 'manual';
        const changedEntity = body.changed_entity;
        const syncedAt = body.synced_at || new Date().toISOString();

        // Validate required fields
        if (!schema?.version || !schema?.domains) {
          const errorResponse = createErrorResponse(
            'Missing required field: schema',
            'VALIDATION_ERROR',
            "The 'schema' field with 'version' and 'domains' is required",
            'schema',
            schema
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Processing schema_sync request:', { 
          trigger,
          schema_version: schema.version,
          domains_count: schema.domains.length,
          context_fact_definitions_count: contextFactDefinitions.length,
          changed_entity: changedEntity,
        });

        // Check if schema version already exists
        const { data: existingSchema } = await supabase
          .from('ssot_schema')
          .select('version')
          .eq('version', schema.version)
          .maybeSingle();

        if (existingSchema) {
          // Same version, no changes needed
          console.log('Schema version already exists, no changes applied:', schema.version);
          responseData = {
            success: true,
            schema_version: schema.version,
            fields_registered: 0,
            context_facts_registered: 0,
            changes_applied: 0,
          };
          break;
        }

        // Store new schema version
        const { error: schemaInsertError } = await supabase
          .from('ssot_schema')
          .insert({
            version: schema.version,
            domains: schema.domains
          });

        if (schemaInsertError) {
          console.error('Error inserting schema:', schemaInsertError);
          const errorResponse = createErrorResponse(
            'Failed to store schema',
            'DATABASE_ERROR',
            schemaInsertError.message,
            'schema',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('New schema version stored:', schema.version);

        // Count total fields for response
        const fieldsRegistered = schema.domains.reduce(
          (sum: number, d: SSOTSchemaDomain) => sum + d.field_count, 0
        );

        // Store context fact definitions
        let contextFactsRegistered = 0;
        for (const def of contextFactDefinitions) {
          const { error: defError } = await supabase
            .from('ssot_context_fact_definitions')
            .upsert({
              schema_version: schema.version,
              fact_key: def.fact_key,
              display_name: def.display_name,
              fact_type: def.fact_type,
              category: def.category,
              default_domains: def.default_domains || [],
              allowed_values: def.allowed_values || null,
            }, { onConflict: 'schema_version,fact_key' });

          if (defError) {
            console.error(`Error upserting context fact definition ${def.fact_key}:`, defError);
          } else {
            contextFactsRegistered++;
          }
        }

        console.log(`Schema sync complete: ${fieldsRegistered} fields registered, ${contextFactsRegistered} context fact definitions`);

        // Log the trigger and changed entity for debugging
        if (changedEntity) {
          console.log('Changed entity:', changedEntity);
        }

        responseData = {
          success: true,
          schema_version: schema.version,
          fields_registered: fieldsRegistered,
          context_facts_registered: contextFactsRegistered,
          changes_applied: 1,
        };
        break;
      }

      case 'send_meeting_proposal': {
        // Validate this is from AbiVC
        if (callingPlatform !== 'abivc') {
          const errorResponse = createErrorResponse(
            'Unauthorized',
            'AUTH_ERROR',
            'This action requires AbiVC authentication via x-platform-secret header',
            'x-platform-secret',
            null
          );
          return new Response(
            JSON.stringify(errorResponse),
            { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const meetingPayload = body.payload as Record<string, unknown>;

        // Validate required fields
        if (!meetingPayload?.company_uuid) {
          return new Response(
            JSON.stringify(createErrorResponse('Missing required field: company_uuid', 'VALIDATION_ERROR', "The 'company_uuid' field is required", 'company_uuid', null)),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!meetingPayload?.proposal_id) {
          return new Response(
            JSON.stringify(createErrorResponse('Missing required field: proposal_id', 'VALIDATION_ERROR', "The 'proposal_id' field is required", 'proposal_id', null)),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (!meetingPayload?.title) {
          return new Response(
            JSON.stringify(createErrorResponse('Missing required field: title', 'VALIDATION_ERROR', "The 'title' field is required", 'title', null)),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const companyUuid = meetingPayload.company_uuid as string;
        const selectedSlot = meetingPayload.selected_slot as { start_at?: string; end_at?: string; label?: string } | undefined;
        const durationMinutes = meetingPayload.duration_minutes as number | undefined;

        console.log('Processing send_meeting_proposal:', { company_uuid: companyUuid, proposal_id: meetingPayload.proposal_id });

        // Look up company
        const { data: meetingCompany, error: meetingCompanyError } = await supabase
          .from('companies')
          .select('id')
          .eq('id', companyUuid)
          .single();

        if (meetingCompanyError || !meetingCompany) {
          return new Response(
            JSON.stringify(createErrorResponse('Company not found', 'NOT_FOUND', `No company found with UUID: ${companyUuid}`, 'company_uuid', companyUuid)),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Find company owner to assign the approval
        const { data: ownerProfile } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('company_id', meetingCompany.id)
          .eq('company_role', 'owner')
          .limit(1)
          .single();

        if (!ownerProfile) {
          return new Response(
            JSON.stringify(createErrorResponse('Company owner not found', 'NOT_FOUND', 'No owner profile found for this company', 'company_uuid', companyUuid)),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Format description from slot info
        const description = selectedSlot?.label
          ? `${selectedSlot.label} — ${durationMinutes || 30} minutes`
          : `${durationMinutes || 30} minute meeting`;

        // Create approval request
        const { data: approvalData, error: approvalError } = await supabase
          .from('approval_requests')
          .insert({
            company_id: meetingCompany.id,
            assigned_to: ownerProfile.user_id,
            title: meetingPayload.title as string,
            description,
            source: 'abivc_meeting',
            source_reference_id: meetingPayload.proposal_id as string,
            original_payload: meetingPayload,
            status: 'pending',
          })
          .select('id')
          .single();

        if (approvalError) {
          throw new Error(`Failed to create approval request: ${approvalError.message}`);
        }

        responseData = {
          success: true,
          approval_request_id: approvalData.id,
          message: 'Meeting proposal received and pending founder approval',
        };
        break;
      }

      case 'confirm_meeting': {
        // AbiVC calls this when both sides have approved
        if (callingPlatform !== 'abivc') {
          return new Response(
            JSON.stringify(createErrorResponse('Unauthorized', 'AUTH_ERROR', 'This action requires AbiVC authentication', 'x-platform-secret', null)),
            { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const confirmPayload = body.payload as Record<string, unknown>;
        const confirmProposalId = confirmPayload?.proposal_id as string;
        const confirmCompanyUuid = confirmPayload?.company_uuid as string;

        if (!confirmProposalId || !confirmCompanyUuid) {
          return new Response(
            JSON.stringify(createErrorResponse('Missing required fields', 'VALIDATION_ERROR', 'proposal_id and company_uuid are required', 'payload', null)),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Processing confirm_meeting:', { proposal_id: confirmProposalId, company_uuid: confirmCompanyUuid });

        // Look up the approval request by source_reference_id
        const { data: approvalReq, error: approvalLookupError } = await supabase
          .from('approval_requests')
          .select('*')
          .eq('source_reference_id', confirmProposalId)
          .eq('company_id', confirmCompanyUuid)
          .eq('source', 'abivc_meeting')
          .single();

        if (approvalLookupError || !approvalReq) {
          return new Response(
            JSON.stringify(createErrorResponse('Approval request not found', 'NOT_FOUND', `No approval found for proposal_id: ${confirmProposalId}`, 'proposal_id', confirmProposalId)),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Get meeting details from original payload
        const confirmOrigPayload = approvalReq.original_payload as Record<string, unknown> | null;
        const confirmSlot = (confirmPayload.selected_slot || confirmOrigPayload?.selected_slot) as { start_at?: string; end_at?: string } | undefined;
        const confirmTitle = (confirmPayload.title as string) || (confirmOrigPayload?.title as string) || 'Meeting';

        // Create calendar event for the founder
        if (confirmSlot?.start_at && confirmSlot?.end_at) {
          const { error: calEventError } = await supabase.from('calendar_events').insert({
            company_id: confirmCompanyUuid,
            created_by: approvalReq.assigned_to,
            title: confirmTitle,
            event_type: 'private',
            start_at: confirmSlot.start_at,
            end_at: confirmSlot.end_at,
            notes: `Meeting confirmed (proposal: ${confirmProposalId})`,
            attendees: [],
          });

          if (calEventError) {
            console.error('Failed to create calendar event:', calEventError.message);
          }
        }

        // Update approval status to approved if it was still pending
        if (approvalReq.status === 'pending' || approvalReq.status === 'deferred') {
          await supabase
            .from('approval_requests')
            .update({ status: 'approved', resolved_at: new Date().toISOString() })
            .eq('id', approvalReq.id);
        }

        responseData = {
          success: true,
          message: 'Meeting confirmed and calendar event created',
        };
        break;
      }

      case 'respond_meeting_proposal': {
        // AbiVC responds to our outbound meeting proposal
        if (callingPlatform !== 'abivc') {
          return new Response(
            JSON.stringify(createErrorResponse('Unauthorized', 'AUTH_ERROR', 'This action requires AbiVC authentication', 'x-platform-secret', null)),
            { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const respondPayload = body.payload as Record<string, unknown>;
        const respondProposalId = respondPayload?.proposal_id as string;
        const respondResponse = respondPayload?.response as string;

        if (!respondProposalId || !respondResponse) {
          return new Response(
            JSON.stringify(createErrorResponse('Missing required fields', 'VALIDATION_ERROR', 'proposal_id and response are required', 'payload', null)),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Processing respond_meeting_proposal:', { proposal_id: respondProposalId, response: respondResponse });

        // Find the outbound_meeting approval request
        const { data: outboundApproval, error: outboundLookupError } = await supabase
          .from('approval_requests')
          .select('*')
          .eq('source', 'outbound_meeting')
          .eq('status', 'approved')
          .limit(100);

        // Find the one with matching proposal context (match by looking at original_payload)
        let matchedApproval = null;
        if (outboundApproval) {
          // Since we don't store proposal_id on outbound approvals yet, match by status
          // In a production system, you'd store the proposal_id in source_reference_id
          matchedApproval = outboundApproval[0]; // Simplified matching
        }

        if (respondResponse === 'approve' && matchedApproval) {
          // Both sides approved - create calendar event
          const origPayload = matchedApproval.original_payload as Record<string, unknown>;
          const slot = origPayload?.selected_slot as { start_at?: string; end_at?: string } | undefined;
          const meetTitle = (matchedApproval.title as string) || 'Meeting';

          if (slot?.start_at && slot?.end_at) {
            await supabase.from('calendar_events').insert({
              company_id: matchedApproval.company_id,
              created_by: matchedApproval.assigned_to,
              title: meetTitle,
              event_type: 'private',
              start_at: slot.start_at,
              end_at: slot.end_at,
              notes: `Meeting confirmed (outbound proposal)`,
              attendees: [],
            });
          }
        }

        responseData = {
          success: true,
          message: `Meeting proposal ${respondResponse}d`,
        };
        break;
      }

      default: {
        // Log unknown action
        await supabase.from('platform_sync_log').insert({
          direction: 'inbound',
          action,
          status: 'error',
          request_data: requestData,
          error_message: `Unknown action: ${action}`,
        });

        const errorResponse = createErrorResponse(
          `Unknown action: ${action}`,
          'UNKNOWN_ACTION',
          `The action '${action}' is not recognized. Valid actions are: health, ping, verify-secret, create_user, sync_company, receive_output, receive_message, receive_dd_plan, receive_diligence_plan, ssot_sync, schema_sync, send_meeting_proposal, confirm_meeting, respond_meeting_proposal`,
          'action',
          action
        );

        return new Response(
          JSON.stringify(errorResponse),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
    }

    // Log successful request
    await supabase.from('platform_sync_log').insert({
      direction: 'inbound',
      action,
      status: 'success',
      request_data: requestData,
      response_data: responseData,
    });

    // Return success response
    return new Response(
      JSON.stringify(responseData),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error in abi-platform-api:', errorMessage);

    // Log error
    await supabase.from('platform_sync_log').insert({
      direction: 'inbound',
      action,
      status: 'error',
      request_data: requestData,
      error_message: errorMessage,
    });

    const errorResponse = createErrorResponse(
      'Internal server error',
      'INTERNAL_ERROR',
      errorMessage,
      undefined,
      undefined
    );

    return new Response(
      JSON.stringify(errorResponse),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
