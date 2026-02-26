import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Resend } from 'https://esm.sh/resend@4.0.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface AuthEmailRequest {
  action: 'password-reset' | 'verify-email' | 'invite';
  email: string;
  redirect_to?: string;
  company_name?: string;
  inviter_name?: string;
}

const resend = new Resend(Deno.env.get('RESEND_API_KEY'));

// Email templates
function passwordResetTemplate(resetLink: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5;">
  <div style="max-width: 560px; margin: 0 auto; padding: 40px 20px;">
    <div style="background-color: white; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
      <h1 style="color: #18181b; font-size: 24px; font-weight: 600; margin: 0 0 24px 0;">Reset Your Password</h1>
      <p style="color: #52525b; font-size: 16px; line-height: 24px; margin: 0 0 24px 0;">
        You requested to reset your password. Click the button below to set a new password:
      </p>
      <a href="${resetLink}" style="display: inline-block; background-color: #18181b; color: white; text-decoration: none; font-size: 16px; font-weight: 500; padding: 12px 24px; border-radius: 6px; margin: 0 0 24px 0;">Reset Password</a>
      <p style="color: #71717a; font-size: 14px; line-height: 20px; margin: 0;">
        If you didn't request this, you can safely ignore this email.<br>
        This link will expire in 1 hour.
      </p>
    </div>
  </div>
</body>
</html>
  `;
}

function inviteTemplate(inviteLink: string, companyName: string, inviterName?: string): string {
  const inviterText = inviterName ? `${inviterName} has invited you` : 'You have been invited';
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5;">
  <div style="max-width: 560px; margin: 0 auto; padding: 40px 20px;">
    <div style="background-color: white; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
      <h1 style="color: #18181b; font-size: 24px; font-weight: 600; margin: 0 0 24px 0;">You're Invited!</h1>
      <p style="color: #52525b; font-size: 16px; line-height: 24px; margin: 0 0 24px 0;">
        ${inviterText} to join <strong>${companyName}</strong> on our platform.
      </p>
      <p style="color: #52525b; font-size: 16px; line-height: 24px; margin: 0 0 24px 0;">
        Click the button below to accept the invitation and set up your account:
      </p>
      <a href="${inviteLink}" style="display: inline-block; background-color: #18181b; color: white; text-decoration: none; font-size: 16px; font-weight: 500; padding: 12px 24px; border-radius: 6px; margin: 0 0 24px 0;">Accept Invitation</a>
      <p style="color: #71717a; font-size: 14px; line-height: 20px; margin: 0;">
        This link will expire in 24 hours.
      </p>
    </div>
  </div>
</body>
</html>
  `;
}

function verifyEmailTemplate(verifyLink: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5;">
  <div style="max-width: 560px; margin: 0 auto; padding: 40px 20px;">
    <div style="background-color: white; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
      <h1 style="color: #18181b; font-size: 24px; font-weight: 600; margin: 0 0 24px 0;">Verify Your Email</h1>
      <p style="color: #52525b; font-size: 16px; line-height: 24px; margin: 0 0 24px 0;">
        Thanks for signing up! Please verify your email address by clicking the button below:
      </p>
      <a href="${verifyLink}" style="display: inline-block; background-color: #18181b; color: white; text-decoration: none; font-size: 16px; font-weight: 500; padding: 12px 24px; border-radius: 6px; margin: 0 0 24px 0;">Verify Email</a>
      <p style="color: #71717a; font-size: 14px; line-height: 20px; margin: 0;">
        If you didn't create an account, you can safely ignore this email.
      </p>
    </div>
  </div>
</body>
</html>
  `;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const resendApiKey = Deno.env.get('RESEND_API_KEY');

    if (!resendApiKey) {
      console.error('RESEND_API_KEY not configured');
      return new Response(JSON.stringify({ error: 'Email service not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const { action, email, redirect_to, company_name, inviter_name }: AuthEmailRequest = await req.json();

    if (!email) {
      return new Response(JSON.stringify({ error: 'Email is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Determine the origin for redirect URLs
    const origin = redirect_to?.split('/').slice(0, 3).join('/') || Deno.env.get('SITE_URL') || 'https://friendly-fam-portal.lovable.app';

    console.log(`Processing ${action} email request for: ${email}`);

    switch (action) {
      case 'password-reset': {
        // Generate password reset link
        const { data, error } = await supabaseAdmin.auth.admin.generateLink({
          type: 'recovery',
          email: email,
          options: {
            redirectTo: `${origin}/reset-password`,
          },
        });

        if (error) {
          console.error('Error generating reset link:', error);
          throw error;
        }

        const resetLink = data.properties.action_link;
        console.log('Generated reset link for:', email);

        // Send email via Resend
        const emailResult = await resend.emails.send({
          from: 'noreply@dashboard.abifound.com',
          to: [email],
          subject: 'Reset your password',
          html: passwordResetTemplate(resetLink),
        });

        if (emailResult.error) {
          console.error('Resend delivery error:', emailResult.error);
          return new Response(JSON.stringify({ error: emailResult.error.message }), {
            status: 502,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        console.log('Password reset email sent:', emailResult);

        return new Response(JSON.stringify({
          success: true,
          message: 'Password reset email sent',
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'verify-email': {
        // Generate email verification link using magiclink for existing users
        const { data, error } = await supabaseAdmin.auth.admin.generateLink({
          type: 'magiclink',
          email: email,
          options: {
            redirectTo: `${origin}/login`,
          },
        });

        if (error) {
          console.error('Error generating verification link:', error);
          throw error;
        }

        const verifyLink = data.properties.action_link;

        // Send email via Resend
        const emailResult = await resend.emails.send({
          from: 'noreply@dashboard.abifound.com',
          to: [email],
          subject: 'Verify your email address',
          html: verifyEmailTemplate(verifyLink),
        });

        if (emailResult.error) {
          console.error('Resend delivery error:', emailResult.error);
          return new Response(JSON.stringify({ error: emailResult.error.message }), {
            status: 502,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        console.log('Verification email sent:', emailResult);

        return new Response(JSON.stringify({
          success: true,
          message: 'Verification email sent',
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'invite': {
        if (!company_name) {
          return new Response(JSON.stringify({ error: 'Company name is required for invite emails' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Generate invite link (magic link)
        const { data, error } = await supabaseAdmin.auth.admin.generateLink({
          type: 'invite',
          email: email,
          options: {
            redirectTo: `${origin}/reset-password?type=invite`,
          },
        });

        if (error) {
          console.error('Error generating invite link:', error);
          throw error;
        }

        const inviteLink = data.properties.action_link;
        console.log('Generated invite link for:', email);

        // Send email via Resend
        const emailResult = await resend.emails.send({
          from: 'noreply@dashboard.abifound.com',
          to: [email],
          subject: `You've been invited to join ${company_name}`,
          html: inviteTemplate(inviteLink, company_name, inviter_name),
        });

        if (emailResult.error) {
          console.error('Resend delivery error:', emailResult.error);
          return new Response(JSON.stringify({ error: emailResult.error.message }), {
            status: 502,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        console.log('Invite email sent:', emailResult);

        return new Response(JSON.stringify({
          success: true,
          message: 'Invite email sent',
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      default:
        return new Response(JSON.stringify({ error: 'Invalid action' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
  } catch (error: unknown) {
    console.error('Error in send-auth-email:', error);
    const message = error instanceof Error ? error.message : 'Internal server error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
