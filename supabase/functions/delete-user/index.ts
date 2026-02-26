import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Get the authorization header to verify the caller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      console.error("No authorization header provided");
      return new Response(
        JSON.stringify({ success: false, error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create a client with the user's token to verify they're an admin
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user: callerUser }, error: authError } = await userClient.auth.getUser();
    if (authError || !callerUser) {
      console.error("Auth error:", authError);
      return new Response(
        JSON.stringify({ success: false, error: "Invalid authentication" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if caller is an admin
    const { data: callerRole, error: roleError } = await userClient
      .from("user_roles")
      .select("role")
      .eq("user_id", callerUser.id)
      .single();

    if (roleError || callerRole?.role !== "admin") {
      console.error("Not an admin:", roleError);
      return new Response(
        JSON.stringify({ success: false, error: "Admin access required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse the request body
    const requestBody = await req.json();
    const { action, user_id, password } = requestBody;

    // Create admin client with service role for admin operations
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Handle set-password action
    if (action === "set-password") {
      if (!user_id || !password) {
        return new Response(
          JSON.stringify({ success: false, error: "user_id and password are required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      console.log(`Admin ${callerUser.email} setting password for user ${user_id}`);

      const { error: updateError } = await adminClient.auth.admin.updateUserById(user_id, {
        password: password
      });

      if (updateError) {
        console.error("Error setting password:", updateError);
        return new Response(
          JSON.stringify({ success: false, error: updateError.message }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      console.log(`Successfully set password for user ${user_id}`);
      return new Response(
        JSON.stringify({ success: true, message: "Password updated successfully" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Default action: delete user
    if (!user_id) {
      return new Response(
        JSON.stringify({ success: false, error: "user_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Admin ${callerUser.email} deleting user ${user_id}`);

    // Prevent self-deletion
    if (user_id === callerUser.id) {
      return new Response(
        JSON.stringify({ success: false, error: "Cannot delete your own account" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Reuse adminClient created above

    // Delete in order to handle any dependencies
    // 1. Delete messages sent by user
    const { error: messagesError } = await adminClient
      .from("messages")
      .delete()
      .eq("sender_id", user_id);
    if (messagesError) {
      console.error("Error deleting messages:", messagesError);
    }

    // 2. Delete conversation participants
    const { error: participantsError } = await adminClient
      .from("conversation_participants")
      .delete()
      .eq("user_id", user_id);
    if (participantsError) {
      console.error("Error deleting conversation participants:", participantsError);
    }

    // 3. Delete notifications
    const { error: notificationsError } = await adminClient
      .from("notifications")
      .delete()
      .eq("user_id", user_id);
    if (notificationsError) {
      console.error("Error deleting notifications:", notificationsError);
    }

    // 4. Delete updates authored by user
    const { error: updatesError } = await adminClient
      .from("updates")
      .delete()
      .eq("author_id", user_id);
    if (updatesError) {
      console.error("Error deleting updates:", updatesError);
    }

    // 5. Delete user roles
    const { error: rolesError } = await adminClient
      .from("user_roles")
      .delete()
      .eq("user_id", user_id);
    if (rolesError) {
      console.error("Error deleting user roles:", rolesError);
    }

    // 6. Delete profile
    const { error: profileError } = await adminClient
      .from("profiles")
      .delete()
      .eq("user_id", user_id);
    if (profileError) {
      console.error("Error deleting profile:", profileError);
    }

    // 7. Delete auth user using admin API
    const { error: authDeleteError } = await adminClient.auth.admin.deleteUser(user_id);
    if (authDeleteError) {
      console.error("Error deleting auth user:", authDeleteError);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "Failed to delete auth user",
          details: authDeleteError.message 
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Successfully deleted user ${user_id} and all associated data`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "User and all associated data deleted successfully" 
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Unexpected error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: "Internal server error",
        details: errorMessage 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
