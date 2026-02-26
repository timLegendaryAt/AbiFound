import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { AlertTriangle, UserX, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ImpersonationInfo {
  targetUserEmail: string;
  reason?: string;
  startedAt: string;
}

export function ImpersonationBanner() {
  const { isImpersonating, endImpersonation, user } = useAuth();
  const [impersonationInfo, setImpersonationInfo] = useState<ImpersonationInfo | null>(null);
  const [duration, setDuration] = useState('');

  useEffect(() => {
    const storedData = localStorage.getItem('impersonation_data');
    if (storedData) {
      try {
        const data = JSON.parse(storedData);
        setImpersonationInfo({
          targetUserEmail: data.targetUserEmail,
          reason: data.reason,
          startedAt: data.startedAt,
        });
      } catch {
        // Ignore parse errors
      }
    }
  }, [isImpersonating]);

  useEffect(() => {
    if (!impersonationInfo?.startedAt) return;

    const updateDuration = () => {
      const start = new Date(impersonationInfo.startedAt).getTime();
      const now = Date.now();
      const diffMs = now - start;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      
      if (diffHours > 0) {
        setDuration(`${diffHours}h ${diffMins % 60}m`);
      } else {
        setDuration(`${diffMins}m`);
      }
    };

    updateDuration();
    const interval = setInterval(updateDuration, 60000);
    return () => clearInterval(interval);
  }, [impersonationInfo?.startedAt]);

  if (!isImpersonating) return null;

  return (
    <div className="sticky top-0 left-0 right-0 z-50 bg-amber-500 text-black px-3 py-1.5 flex items-center justify-center gap-3 shadow-md">
      <AlertTriangle className="h-4 w-4 flex-shrink-0" />
      <div className="flex items-center gap-3 font-medium text-sm">
        <span>
          Impersonation Mode: Viewing as <strong>{user?.email}</strong>
        </span>
        {impersonationInfo?.reason && (
          <span className="text-black/70">• Reason: {impersonationInfo.reason}</span>
        )}
        {duration && (
          <span className="flex items-center gap-1 text-black/70">
            <Clock className="h-4 w-4" />
            {duration}
          </span>
        )}
      </div>
      <Button 
        variant="outline" 
        size="sm" 
        onClick={endImpersonation}
        className="bg-white/20 hover:bg-white/30 border-black/20 text-black"
      >
        <UserX className="h-4 w-4 mr-2" />
        Return to Admin
      </Button>
    </div>
  );
}
