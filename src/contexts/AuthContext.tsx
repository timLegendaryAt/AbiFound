// @refresh reset
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

type SubscriptionTier = 'free' | 'tier1';
type CompanyRole = 'owner' | 'admin' | 'member';

interface Company {
  id: string;
  name: string;
  tier: SubscriptionTier;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isAdmin: boolean;
  isActuallyAdmin: boolean;
  company: Company | null;
  tier: SubscriptionTier;
  companyRole: CompanyRole | null;
  profileAvatarUrl: string | null;
  onboardingCompleted: boolean;
  welcomeCompleted: boolean;
  isImpersonating: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  impersonateUser: (targetUserId: string, reason?: string) => Promise<void>;
  endImpersonation: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const IMPERSONATION_KEY = 'impersonation_data';

interface ImpersonationData {
  adminUserId: string;
  adminAccessToken: string;
  adminRefreshToken: string;
  targetUserEmail: string;
  reason?: string;
  startedAt: string;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [company, setCompany] = useState<Company | null>(null);
  const [tier, setTier] = useState<SubscriptionTier>('free');
  const [companyRole, setCompanyRole] = useState<CompanyRole | null>(null);
  const [isImpersonating, setIsImpersonating] = useState(false);
  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string | null>(null);
  const [onboardingCompleted, setOnboardingCompleted] = useState(true);
  const [welcomeCompleted, setWelcomeCompleted] = useState(true);

  const checkAdminRole = async (userId: string) => {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'admin')
      .maybeSingle();

    if (error) {
      console.error('Error checking admin role:', error);
      return false;
    }
    return !!data;
  };

  const fetchCompanyInfo = async (userId: string) => {
    try {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('company_id, company_role, avatar_url, onboarding_completed, welcome_completed, source')
        .eq('user_id', userId)
        .single();

      if (profileError || !profile?.company_id) {
        setCompany(null);
        setTier('free');
        setCompanyRole(null);
        setProfileAvatarUrl(profile?.avatar_url ?? null);
        // If no source, treat as onboarded (manual signup)
        setOnboardingCompleted(profile?.onboarding_completed ?? true);
        setWelcomeCompleted(profile?.welcome_completed ?? true);
        return;
      }

      setProfileAvatarUrl(profile.avatar_url ?? null);
      setOnboardingCompleted(profile.onboarding_completed ?? true);
      setWelcomeCompleted(profile.welcome_completed ?? true);

      // Set company role
      setCompanyRole(profile.company_role as CompanyRole | null);

      const { data: companyData, error: companyError } = await supabase
        .from('companies')
        .select('id, name, tier')
        .eq('id', profile.company_id)
        .single();

      if (companyError || !companyData) {
        setCompany(null);
        setTier('free');
        return;
      }

      setCompany({
        id: companyData.id,
        name: companyData.name,
        tier: companyData.tier as SubscriptionTier,
      });
      setTier(companyData.tier as SubscriptionTier);
    } catch (error) {
      console.error('Error fetching company info:', error);
      setCompany(null);
      setTier('free');
      setCompanyRole(null);
    }
  };

  useEffect(() => {
    // Check if we're in an impersonation session
    const storedData = localStorage.getItem(IMPERSONATION_KEY);
    if (storedData) {
      try {
        JSON.parse(storedData); // Validate it's valid JSON
        setIsImpersonating(true);
      } catch {
        localStorage.removeItem(IMPERSONATION_KEY);
      }
    }
  }, []);

  useEffect(() => {
    // onAuthStateChange is the single source of truth.
    // It fires INITIAL_SESSION on startup — including after an OAuth redirect
    // where the token is in the URL hash. This prevents the race condition
    // where getSession() resolves null before the hash is parsed.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        console.log('[AUTH] onAuthStateChange fired:', event, '| user:', session?.user?.email ?? 'null', '| session:', !!session);
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          // Defer Supabase calls to prevent auth deadlock
          setTimeout(async () => {
            console.log('[AUTH] setTimeout: fetching admin/company for', session.user.email);
            try {
              const adminStatus = await checkAdminRole(session.user.id);
              setIsAdmin(adminStatus);
              await fetchCompanyInfo(session.user.id);
              await supabase
                .from('profiles')
                .update({ last_login: new Date().toISOString() })
                .eq('user_id', session.user.id);
              console.log('[AUTH] setTimeout: done fetching, setting isLoading=false');
            } catch (error) {
              console.error('Error in auth state change:', error);
            }
            setIsLoading(false);
          }, 0);
        } else {
          console.log('[AUTH] No session — setting isLoading=false with null user');
          setIsAdmin(false);
          setCompany(null);
          setTier('free');
          setCompanyRole(null);
          setIsLoading(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    const isCustomDomain =
      !window.location.hostname.includes('lovable.app') &&
      !window.location.hostname.includes('lovableproject.com');

    if (isCustomDomain) {
      // On custom domains, bypass the auth-bridge by getting the OAuth URL directly
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/login`,
          skipBrowserRedirect: true, // Prevents automatic redirect through auth-bridge
        },
      });

      if (error) {
        console.error('Error signing in with Google:', error);
        throw error;
      }

      // Validate and redirect manually (security: prevent open redirect)
      if (data?.url) {
        const oauthUrl = new URL(data.url);
        const allowedHosts = ['accounts.google.com', 'zerjlcrcpobqbxylqaqa.supabase.co'];
        if (!allowedHosts.some((host) => oauthUrl.hostname === host)) {
          throw new Error('Invalid OAuth redirect URL');
        }
        window.location.href = data.url;
      }
    } else {
      // On Lovable preview/staging domains, use the normal flow (auth-bridge works fine)
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/login`,
        },
      });

      if (error) {
        console.error('Error signing in with Google:', error);
        throw error;
      }
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error('Error signing in with email:', error);
      throw error;
    }
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });

    if (error) {
      console.error('Error signing up:', error);
      throw error;
    }
  };

  const signOut = async () => {
    // Clear impersonation state
    localStorage.removeItem(IMPERSONATION_KEY);
    setIsImpersonating(false);
    
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('Error signing out:', error);
      throw error;
    }
  };

  const impersonateUser = async (targetUserId: string, reason?: string) => {
    try {
      // Get current session BEFORE making the switch
      const currentSession = session;
      if (!currentSession || !user) {
        throw new Error('No active session');
      }

      const { data, error } = await supabase.functions.invoke('impersonate-user', {
        body: { target_user_id: targetUserId, reason },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || 'Failed to impersonate user');

      // Store admin session data for later restoration
      const impersonationData: ImpersonationData = {
        adminUserId: user.id,
        adminAccessToken: currentSession.access_token,
        adminRefreshToken: currentSession.refresh_token,
        targetUserEmail: data.target_email,
        reason: reason,
        startedAt: new Date().toISOString(),
      };
      localStorage.setItem(IMPERSONATION_KEY, JSON.stringify(impersonationData));

      // Use verifyOtp to seamlessly switch sessions (NO REDIRECT!)
      const { data: verifyData, error: verifyError } = await supabase.auth.verifyOtp({
        token_hash: data.token_hash,
        type: 'magiclink',
      });

      if (verifyError) {
        // Clean up if switch failed
        localStorage.removeItem(IMPERSONATION_KEY);
        throw verifyError;
      }

      // Force immediate state update with new session (fixes stale state in hooks)
      if (verifyData.session) {
        setSession(verifyData.session);
        setUser(verifyData.session.user);
        
        // Fetch company info for the impersonated user
        await fetchCompanyInfo(verifyData.session.user.id);
      }

      setIsImpersonating(true);
      // The auth state listener will automatically update user/session
    } catch (error) {
      console.error('Error impersonating user:', error);
      throw error;
    }
  };

  const endImpersonation = async () => {
    const storedData = localStorage.getItem(IMPERSONATION_KEY);
    if (!storedData) {
      console.error('No impersonation session found');
      return;
    }

    try {
      const impersonationData: ImpersonationData = JSON.parse(storedData);

      // Restore the admin's original session
      const { error } = await supabase.auth.setSession({
        access_token: impersonationData.adminAccessToken,
        refresh_token: impersonationData.adminRefreshToken,
      });

      if (error) {
        console.error('Error restoring admin session:', error);
        // If token expired, redirect to login
        localStorage.removeItem(IMPERSONATION_KEY);
        await supabase.auth.signOut();
        window.location.href = '/login';
        return;
      }

      // Clear impersonation state
      localStorage.removeItem(IMPERSONATION_KEY);
      setIsImpersonating(false);

      // Redirect back to admin companies page
      window.location.href = '/admin/companies';
    } catch (error) {
      console.error('Error ending impersonation:', error);
      localStorage.removeItem(IMPERSONATION_KEY);
      await supabase.auth.signOut();
      window.location.href = '/login';
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        isAdmin,
        isActuallyAdmin: isAdmin || isImpersonating,
        company,
        tier,
        companyRole,
        profileAvatarUrl,
        onboardingCompleted,
        welcomeCompleted,
        isImpersonating,
        signInWithGoogle,
        signInWithEmail,
        signUp,
        signOut,
        impersonateUser,
        endImpersonation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
