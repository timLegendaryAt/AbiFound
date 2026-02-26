import { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { AlertCircle } from 'lucide-react';

const LOGIN_LOCKOUT_KEY = 'login_lockout';
const MAX_ATTEMPTS = 5;
const BASE_LOCKOUT_SECONDS = 30;
const MAX_LOCKOUT_SECONDS = 900; // 15 minutes

interface LockoutState {
  failedAttempts: number;
  lockoutUntil: number | null;
  lockoutLevel: number;
}

function loadLockoutState(): LockoutState {
  try {
    const raw = sessionStorage.getItem(LOGIN_LOCKOUT_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { failedAttempts: 0, lockoutUntil: null, lockoutLevel: 0 };
}

function saveLockoutState(state: LockoutState) {
  sessionStorage.setItem(LOGIN_LOCKOUT_KEY, JSON.stringify(state));
}

function clearLockoutState() {
  sessionStorage.removeItem(LOGIN_LOCKOUT_KEY);
}

export default function Login() {
  const { user, isLoading, signInWithGoogle, signInWithEmail } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lockout, setLockout] = useState<LockoutState>(loadLockoutState);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const isLockedOut = remainingSeconds > 0;

  // Countdown timer
  useEffect(() => {
    const tick = () => {
      const { lockoutUntil } = loadLockoutState();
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

  useEffect(() => {
    console.log('[LOGIN] useEffect fired — user:', user?.email ?? 'null', '| isLoading:', isLoading);
    if (user && !isLoading) {
      console.log('[LOGIN] Conditions met, navigating to /dashboard');
      navigate('/dashboard', { replace: true });
    }
  }, [user, isLoading, navigate]);

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLockedOut) return;
    setIsSubmitting(true);

    try {
      await signInWithEmail(email, password);
      // Success — clear lockout
      clearLockoutState();
      setLockout({ failedAttempts: 0, lockoutUntil: null, lockoutLevel: 0 });
    } catch (error: any) {
      const current = loadLockoutState();
      const newAttempts = current.failedAttempts + 1;
      let newLockoutUntil = current.lockoutUntil;
      let newLevel = current.lockoutLevel;

      if (newAttempts >= MAX_ATTEMPTS) {
        const duration = Math.min(BASE_LOCKOUT_SECONDS * Math.pow(2, current.lockoutLevel), MAX_LOCKOUT_SECONDS);
        newLockoutUntil = Date.now() + duration * 1000;
        newLevel = current.lockoutLevel + 1;
      }

      const newState: LockoutState = {
        failedAttempts: newAttempts,
        lockoutUntil: newLockoutUntil,
        lockoutLevel: newLevel,
      };
      saveLockoutState(newState);
      setLockout(newState);

      toast({
        variant: 'destructive',
        title: 'Sign in failed',
        description: error.message || 'Invalid email or password',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-sm space-y-6 p-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">Sign In</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Welcome back! Please sign in to continue.
          </p>
        </div>

        {isLockedOut && (
          <div className="flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Too many attempts. Try again in {remainingSeconds}s.</span>
          </div>
        )}

        <form onSubmit={handleEmailSignIn} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isLockedOut}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link to="/forgot-password" className="text-sm text-primary hover:underline">
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={isLockedOut}
            />
          </div>
          <Button type="submit" className="w-full" disabled={isSubmitting || isLockedOut}>
            {isLockedOut
              ? `Locked (${remainingSeconds}s)`
              : isSubmitting
                ? 'Signing in...'
                : 'Sign In'}
          </Button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">Or continue with</span>
          </div>
        </div>

        <Button
          variant="outline"
          className="w-full"
          onClick={() => signInWithGoogle()}
        >
          Sign in with Google
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Don't have an account?{' '}
          <Link to="/signup" className="font-medium text-primary hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
