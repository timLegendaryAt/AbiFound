import { createContext, useContext, ReactNode } from 'react';

export interface PublicViewContextType {
  isPublicView: boolean;
  companyId: string | null;
  pageType: 'dashboard' | 'report' | 'deck' | null;
  companyName: string;
  logoUrl: string | null;
  token: string | null;
}

const PublicViewContext = createContext<PublicViewContextType | undefined>(undefined);

interface PublicViewProviderProps {
  children: ReactNode;
  value: PublicViewContextType;
}

export function PublicViewProvider({ children, value }: PublicViewProviderProps) {
  return (
    <PublicViewContext.Provider value={value}>
      {children}
    </PublicViewContext.Provider>
  );
}

export function usePublicView(): PublicViewContextType {
  const context = useContext(PublicViewContext);
  
  // Return default non-public context if not wrapped in provider
  if (context === undefined) {
    return {
      isPublicView: false,
      companyId: null,
      pageType: null,
      companyName: '',
      logoUrl: null,
      token: null,
    };
  }
  
  return context;
}
