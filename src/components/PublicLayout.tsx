import { ReactNode } from 'react';
import { useTheme } from 'next-themes';

interface PublicLayoutProps {
  children: ReactNode;
  companyName: string;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
}

export function PublicLayout({ children, companyName, logoLightUrl, logoDarkUrl }: PublicLayoutProps) {
  const { resolvedTheme } = useTheme();
  
  const logoUrl = resolvedTheme === 'dark' ? logoDarkUrl : logoLightUrl;
  const fallbackLogo = logoLightUrl || logoDarkUrl;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center px-4">
          <div className="flex items-center gap-3">
            {(logoUrl || fallbackLogo) && (
              <img
                src={logoUrl || fallbackLogo || ''}
                alt={companyName}
                className="h-8 w-auto object-contain"
              />
            )}
            <span className="font-semibold">{companyName}</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t py-4">
        <div className="container px-4">
          <p className="text-xs text-muted-foreground text-center">
            Powered by{' '}
            <a href="https://www.abivc.com/" target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground transition-colors">
              AbiVC
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
