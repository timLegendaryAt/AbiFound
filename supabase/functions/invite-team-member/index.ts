import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Resend } from 'https://esm.sh/resend@4.0.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface InviteRequest {
  action: 'invite' | 'update-role' | 'remove';
  email?: string;
  role?: 'owner' | 'admin' | 'member';
  target_user_id?: string;
}

const resend = new Resend(Deno.env.get('RESEND_API_KEY'));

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Verify caller's JWT using service role client
    const token = authHeader.replace('Bearer ', '');

    // Service role client for admin operations
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const callerId = userData.user.id;

    // supabaseAdmin already created above

    // Get caller's profile (company_id and company_role) and company name
    const { data: callerProfile, error: callerError } = await supabaseAdmin
      .from('profiles')
      .select('company_id, company_role, full_name')
      .eq('user_id', callerId)
      .single();

    if (callerError || !callerProfile) {
      return new Response(JSON.stringify({ error: 'Caller profile not found' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!callerProfile.company_id) {
      return new Response(JSON.stringify({ error: 'You must belong to a company' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get company name for invite emails
    const { data: company } = await supabaseAdmin
      .from('companies')
      .select('name')
      .eq('id', callerProfile.company_id)
      .single();

    const companyName = company?.name || 'the platform';
    const inviterName = callerProfile.full_name || undefined;

  const { action, email, role, target_user_id }: InviteRequest = await req.json();

    // Handle each action
    switch (action) {
      case 'reinvite': {
        // Re-send invite email to existing user who hasn't logged in
        if (!['owner', 'admin'].includes(callerProfile.company_role)) {
          return new Response(JSON.stringify({ error: 'Only owners and admins can re-invite members' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        if (!email) {
          return new Response(JSON.stringify({ error: 'Email is required' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const origin = 'https://abifound.lovable.app';
        const resendApiKey = Deno.env.get('RESEND_API_KEY');

        if (!resendApiKey) {
          return new Response(JSON.stringify({ error: 'Email service not configured' }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        try {
          const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
            type: 'recovery',
            email: email,
            options: {
              redirectTo: `${origin}/reset-password?type=invite`,
            },
          });

          if (linkError) throw linkError;

          const inviteLink = linkData.properties.action_link;

          await resend.emails.send({
            from: 'noreply@dashboard.abifound.com',
            to: [email],
            subject: `You've been invited to join ${companyName}`,
            html: inviteTemplate(inviteLink, companyName, inviterName),
          });

          return new Response(JSON.stringify({ success: true, message: 'Invite re-sent successfully' }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        } catch (emailError) {
          console.error('Error re-sending invite:', emailError);
          return new Response(JSON.stringify({ error: 'Failed to send invite email' }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      }

      case 'invite': {
        // Only owners and admins can invite
        if (!['owner', 'admin'].includes(callerProfile.company_role)) {
          return new Response(JSON.stringify({ error: 'Only owners and admins can invite members' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Only owners can invite other owners
        if (role === 'owner' && callerProfile.company_role !== 'owner') {
          return new Response(JSON.stringify({ error: 'Only owners can invite other owners' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        if (!email || !role) {
          return new Response(JSON.stringify({ error: 'Email and role are required' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Check if user already exists
        const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
        const existingUser = existingUsers?.users?.find(u => u.email?.toLowerCase() === email.toLowerCase());

        if (existingUser) {
          // Check if already in a company
          const { data: existingProfile } = await supabaseAdmin
            .from('profiles')
            .select('company_id')
            .eq('user_id', existingUser.id)
            .single();

          if (existingProfile?.company_id) {
            return new Response(JSON.stringify({ error: 'User already belongs to a company' }), {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }

          // Update existing user's profile to join this company
          const { error: updateError } = await supabaseAdmin
            .from('profiles')
            .update({
              company_id: callerProfile.company_id,
              company_role: role,
            })
            .eq('user_id', existingUser.id);

          if (updateError) throw updateError;

          return new Response(JSON.stringify({
            success: true,
            message: 'Existing user added to company',
            user_id: existingUser.id,
          }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Create new user with auto-confirm
        const tempPassword = crypto.randomUUID().slice(0, 12) + 'Aa1!';
        const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email,
          password: tempPassword,
          email_confirm: true,
        });

        if (createError) {
          console.error('Error creating user:', createError);
          throw createError;
        }

        // Update the profile created by trigger with company info
        const { error: updateError } = await supabaseAdmin
          .from('profiles')
          .update({
            company_id: callerProfile.company_id,
            company_role: role,
          })
          .eq('user_id', newUser.user.id);

        if (updateError) {
          console.error('Error updating profile:', updateError);
          throw updateError;
        }

        // Generate invite link and send email
        const origin = 'https://abifound.lovable.app';
        const resendApiKey = Deno.env.get('RESEND_API_KEY');
        
        if (resendApiKey) {
          try {
            // Generate invite/recovery link for the new user to set their password
            const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
              type: 'recovery',
              email: email,
              options: {
                redirectTo: `${origin}/reset-password?type=invite`,
              },
            });

            if (linkError) {
              console.error('Error generating invite link:', linkError);
            } else {
              const inviteLink = linkData.properties.action_link;
              
              // Send invite email
              const emailResult = await resend.emails.send({
                from: 'noreply@dashboard.abifound.com',
                to: [email],
                subject: `You've been invited to join ${companyName}`,
                html: inviteTemplate(inviteLink, companyName, inviterName),
              });

              console.log('Invite email sent:', emailResult);
            }
          } catch (emailError) {
            console.error('Error sending invite email:', emailError);
            // Don't fail the whole request if email fails - user is still created
          }
        } else {
          console.warn('RESEND_API_KEY not configured, skipping invite email');
        }

        return new Response(JSON.stringify({
          success: true,
          message: 'User invited successfully',
          user_id: newUser.user.id,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'update-role': {
        // Only owners can change roles
        if (callerProfile.company_role !== 'owner') {
          return new Response(JSON.stringify({ error: 'Only owners can change roles' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        if (!target_user_id || !role) {
          return new Response(JSON.stringify({ error: 'Target user ID and role are required' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Prevent self-demotion
        if (target_user_id === callerId) {
          return new Response(JSON.stringify({ error: 'You cannot change your own role' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Verify target is in the same company
        const { data: targetProfile } = await supabaseAdmin
          .from('profiles')
          .select('company_id')
          .eq('user_id', target_user_id)
          .single();

        if (targetProfile?.company_id !== callerProfile.company_id) {
          return new Response(JSON.stringify({ error: 'User not in your company' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const { error: updateError } = await supabaseAdmin
          .from('profiles')
          .update({ company_role: role })
          .eq('user_id', target_user_id);

        if (updateError) throw updateError;

        return new Response(JSON.stringify({
          success: true,
          message: 'Role updated successfully',
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'remove': {
        // Only owners can remove members
        if (callerProfile.company_role !== 'owner') {
          return new Response(JSON.stringify({ error: 'Only owners can remove members' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        if (!target_user_id) {
          return new Response(JSON.stringify({ error: 'Target user ID is required' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Prevent self-removal
        if (target_user_id === callerId) {
          return new Response(JSON.stringify({ error: 'You cannot remove yourself' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Verify target is in the same company
        const { data: targetProfile } = await supabaseAdmin
          .from('profiles')
          .select('company_id')
          .eq('user_id', target_user_id)
          .single();

        if (targetProfile?.company_id !== callerProfile.company_id) {
          return new Response(JSON.stringify({ error: 'User not in your company' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Remove from company (set company_id and company_role to null)
        const { error: updateError } = await supabaseAdmin
          .from('profiles')
          .update({ company_id: null, company_role: null })
          .eq('user_id', target_user_id);

        if (updateError) throw updateError;

        return new Response(JSON.stringify({
          success: true,
          message: 'Member removed successfully',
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
    console.error('Error in invite-team-member:', error);
    const message = error instanceof Error ? error.message : 'Internal server error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
