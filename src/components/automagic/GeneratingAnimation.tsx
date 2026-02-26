// Subtle loading animation for AutoMagic generation states

interface GeneratingAnimationProps {
  message?: string;
}

export function GeneratingAnimation({ 
  message = "Generating visualization" 
}: GeneratingAnimationProps) {
  return (
    <div className="relative overflow-hidden rounded-lg border animate-pulse-glow p-6 bg-card">
      {/* Subtle shimmer overlay */}
      <div 
        className="absolute inset-0 animate-shimmer"
        style={{
          background: 'linear-gradient(90deg, transparent 0%, hsl(var(--primary) / 0.08) 50%, transparent 100%)',
          backgroundSize: '200% 100%',
        }}
      />
      
      {/* Message with animated dots */}
      <div className="relative flex items-center justify-center py-4">
        <div className="flex items-center gap-0.5 text-sm text-muted-foreground">
          <span>{message}</span>
          <span className="animate-dot-pulse" style={{ animationDelay: '0s' }}>.</span>
          <span className="animate-dot-pulse" style={{ animationDelay: '0.2s' }}>.</span>
          <span className="animate-dot-pulse" style={{ animationDelay: '0.4s' }}>.</span>
        </div>
      </div>
    </div>
  );
}
