import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle, KeyRound } from 'lucide-react';
import { PublicViewProvider } from '@/contexts/PublicViewContext';
import { PublicLayout } from '@/components/PublicLayout';
import { InfiniteCanvas } from '@/components/canvas/InfiniteCanvas';
import { RadialBusinessDisplay } from '@/components/canvas/RadialBusinessDisplay';
import { ReportDisplay } from '@/components/temp/ReportDisplay';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type PageType = 'dashboard' | 'report' | 'deck';

interface ValidationResult {
  valid: boolean;
  reason?: string;
  pageType?: PageType;
  companyId?: string;
  companyName?: string;
  logoLightUrl?: string | null;
  logoDarkUrl?: string | null;
}

export default function PublicPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();
  
  // Derive pageType from the URL path
  const pathParts = location.pathname.split('/');
  const pageType = pathParts[pathParts.length - 1] as PageType;
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ValidationResult | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Validate pageType
  const validPageTypes: PageType[] = ['dashboard', 'report', 'deck'];
  const isValidPageType = pageType && validPageTypes.includes(pageType);

  const validateToken = async (tokenToValidate: string) => {
    if (!isValidPageType) {
      setError('Invalid page type');
      return false;
    }

    setIsLoading(true);
    setError(null);

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const response = await fetch(
        `${supabaseUrl}/functions/v1/validate-share-link?pageType=${encodeURIComponent(pageType)}&token=${encodeURIComponent(tokenToValidate)}`
      );
      
      const result: ValidationResult = await response.json();
      
      if (!result.valid) {
        setError(result.reason || 'Invalid link');
        return false;
      } else {
        setData(result);
        return true;
      }
    } catch (err) {
      console.error('Error validating share link:', err);
      setError('Failed to validate link');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-validate if token is in URL
  useEffect(() => {
    if (token) {
      validateToken(token);
    }
  }, [token, pageType, isValidPageType]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualToken.trim()) return;
    
    setIsSubmitting(true);
    const success = await validateToken(manualToken.trim());
    setIsSubmitting(false);
    
    if (success) {
      // Update URL with the token
      setSearchParams({ token: manualToken.trim() });
    }
  };

  // Loading state when validating token from URL
  if (token && isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-muted-foreground">Validating access...</p>
        </div>
      </div>
    );
  }

  // No token provided - show token entry form
  if (!token && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <KeyRound className="h-8 w-8 text-muted-foreground" />
            </div>
            <CardTitle>Access Token Required</CardTitle>
            <CardDescription>
              Enter your access token to view this page. If you don't have one, contact the page owner.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="token">Access Token</Label>
                <Input
                  id="token"
                  type="text"
                  placeholder="Enter your access token"
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>
              {error && (
                <div className="flex items-center gap-2 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4" />
                  <span>{getErrorMessage(error)}</span>
                </div>
              )}
              <Button 
                type="submit" 
                className="w-full" 
                disabled={isSubmitting || !manualToken.trim()}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Validating...
                  </>
                ) : (
                  'Access Page'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Token validation failed
  if (error && token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4 text-center max-w-md px-4">
          <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertCircle className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="text-2xl font-semibold">Link Unavailable</h1>
          <p className="text-muted-foreground">{getErrorMessage(error)}</p>
          <Button variant="outline" onClick={() => navigate('/')}>
            Go to Homepage
          </Button>
        </div>
      </div>
    );
  }

  // Data validated - render the page
  if (!data) return null;

  const publicViewValue = {
    isPublicView: true,
    companyId: data.companyId || null,
    pageType: data.pageType || null,
    companyName: data.companyName || '',
    logoUrl: data.logoLightUrl || data.logoDarkUrl || null,
    token: token || manualToken || null,
  };

  const renderPage = () => {
    switch (data.pageType) {
      case 'dashboard':
        return (
          <InfiniteCanvas>
            <RadialBusinessDisplay />
          </InfiniteCanvas>
        );
      case 'report':
        return <ReportDisplay />;
      case 'deck':
        return (
          <div className="container py-8">
            <div className="text-center text-muted-foreground">
              Deck view coming soon
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <PublicViewProvider value={publicViewValue}>
      <PublicLayout
        companyName={data.companyName || ''}
        logoLightUrl={data.logoLightUrl || null}
        logoDarkUrl={data.logoDarkUrl || null}
      >
        {renderPage()}
      </PublicLayout>
    </PublicViewProvider>
  );
}

function getErrorMessage(error: string): string {
  switch (error) {
    case 'Token required':
      return 'This page requires an access token. Please use the full URL provided by the page owner.';
    case 'Invalid page type':
      return 'This page does not exist.';
    case 'Page type mismatch':
      return 'This access token is not valid for this page.';
    case 'Link not found':
      return 'This access token does not exist or has been deleted.';
    case 'Link is disabled':
      return 'This access token has been disabled by the owner.';
    case 'Link has expired':
      return 'This access token has expired.';
    case 'Visit limit reached':
      return 'This access token has reached its maximum number of uses.';
    default:
      return 'This link is no longer available.';
  }
}
