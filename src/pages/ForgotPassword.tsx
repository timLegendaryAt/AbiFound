import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { ArrowLeft, Mail, CheckCircle, AlertCircle } from 'lucide-react';

const RESET_LOCKOUT_KEY = 'reset_lockout';
const MAX_REQUESTS = 3;
const LOCKOUT_SECONDS = 60;

interface ResetLockout {
  requestCount: number;
  lockoutUntil: number | null;
}

function loadResetLockout(): ResetLockout {
  try {
    const raw = sessionStorage.getItem(RESET_LOCKOUT_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { requestCount: 0, lockoutUntil: null };
}

function saveResetLockout(state: ResetLockout) {
  sessionStorage.setItem(RESET_LOCKOUT_KEY, JSON.stringify(state));
}

export default function ForgotPassword() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [lockout, setLockout] = useState<ResetLockout>(loadResetLockout);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const isLockedOut = remainingSeconds > 0;

  useEffect(() => {
    const tick = () => {
      const { lockoutUntil } = loadResetLockout();
      if (lockoutUntil && lockoutUntil > Date.now()) {
        setRemainingSeconds(Math.ceil((lockoutUntil - Date.now()) / 1000));
      } else {
        setRemainingSeconds(0);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lockout]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLockedOut) return;

    if (!email) {
      toast({
        variant: 'destructive',
        title: 'Email required',
        description: 'Please enter your email address.',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await supabase.functions.invoke('send-auth-email', {
        body: {
          action: 'password-reset',
          email: email,
          redirect_to: window.location.origin,
        },
      });

      if (error) throw error;

      // Increment request count and check for lockout
      const current = loadResetLockout();
      const newCount = current.requestCount + 1;
      const newState: ResetLockout = {
        requestCount: newCount,
        lockoutUntil: newCount >= MAX_REQUESTS ? Date.now() + LOCKOUT_SECONDS * 1000 : current.lockoutUntil,
      };
      saveResetLockout(newState);
      setLockout(newState);

      setIsSuccess(true);
      toast({
        title: 'Email sent',
        description: 'Check your email for a password reset link.',
      });
    } catch (error: any) {
      console.error('Password reset error:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to send reset email. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-full max-w-sm space-y-6 p-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <CheckCircle className="h-8 w-8 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Check Your Email</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              We've sent a password reset link to <strong>{email}</strong>
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            Didn't receive the email? Check your spam folder or{' '}
            <button
              onClick={() => setIsSuccess(false)}
              className="font-medium text-primary hover:underline"
            >
              try again
            </button>
          </p>
          <Link to="/login" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-sm space-y-6 p-6">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <Mail className="h-6 w-6 text-muted-foreground" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-foreground">Forgot Password?</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            No worries, we'll send you reset instructions.
          </p>
        </div>

        {isLockedOut && (
          <div className="flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Too many requests. Please wait {remainingSeconds}s.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              disabled={isLockedOut}
            />
          </div>
          <Button type="submit" className="w-full" disabled={isSubmitting || isLockedOut}>
            {isLockedOut
              ? `Wait (${remainingSeconds}s)`
              : isSubmitting
                ? 'Sending...'
                : 'Send Reset Link'}
          </Button>
        </form>

        <div className="text-center">
          <Link to="/login" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
