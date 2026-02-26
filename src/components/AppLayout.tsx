import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useUnreadMentions } from '@/hooks/useUnreadMentions';
import { useUnreadMessageCount } from '@/hooks/useUnreadMessageCount';
import { useUnreadAssignments } from '@/hooks/useUnreadAssignments';
import { useFeatureAccess } from '@/hooks/useFeatureAccess';
import { usePageVisibility } from '@/hooks/usePageVisibility';
import { useOnboardingStages, type OnboardingStage } from '@/hooks/useOnboardingStages';
import { Button } from '@/components/ui/button';
import { Menu, Settings, LayoutDashboard, FileText, Presentation, Briefcase, ClipboardCheck, CalendarDays, Users, MessageSquare, LogOut, Shield } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ImpersonationBanner } from '@/components/ImpersonationBanner';
import { AbiChatWidget } from '@/components/AbiChatWidget';
import { NotificationPopover } from '@/components/NotificationPopover';
import { OnboardingProgressPopover } from '@/components/OnboardingProgressPopover';
import { OnboardingStageOverlay } from '@/components/OnboardingStageOverlay';

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, isAdmin, signOut, isImpersonating, profileAvatarUrl } = useAuth();
  const location = useLocation();
  const { hasUnreadMentions } = useUnreadMentions();
  const { hasUnreadAssignments } = useUnreadAssignments();
  const { hasUnread: hasUnreadMessages } = useUnreadMessageCount();
  const { hasAccess } = useFeatureAccess();
  const { isPageVisible } = usePageVisibility();
  const { stages, completedStageIds, currentStage, allComplete, completeStage } = useOnboardingStages();

  const [openStage, setOpenStage] = useState<OnboardingStage | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const menuTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settingsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openMenu = useCallback(() => {
    if (menuTimer.current) clearTimeout(menuTimer.current);
    setMenuOpen(true);
  }, []);
  const closeMenu = useCallback(() => {
    menuTimer.current = setTimeout(() => setMenuOpen(false), 5000);
  }, []);
  const openSettings = useCallback(() => {
    if (settingsTimer.current) clearTimeout(settingsTimer.current);
    setSettingsOpen(true);
  }, []);
  const closeSettings = useCallback(() => {
    settingsTimer.current = setTimeout(() => setSettingsOpen(false), 5000);
  }, []);

  // Auto-show first incomplete stage when user has zero progress
  useEffect(() => {
    if (currentStage && completedStageIds.length === 0 && !openStage) {
      setOpenStage(currentStage);
    }
  }, [currentStage?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleOpenStage = useCallback((stage: OnboardingStage) => {
    setOpenStage(stage);
  }, []);

  const handleCompleteAndAdvance = useCallback(async () => {
    if (!openStage) return;
    await completeStage.mutateAsync(openStage.id);
    const nextCompletedIds = [...completedStageIds, openStage.id];
    const nextIncomplete = stages.find(s => !nextCompletedIds.includes(s.id));
    if (nextIncomplete) {
      setOpenStage(nextIncomplete);
    } else {
      setOpenStage(null);
    }
  }, [openStage, stages, completedStageIds, completeStage]);

  const handleCloseOverlay = useCallback(() => {
    setOpenStage(null);
  }, []);

  const allNavItems = [
    { path: '/dashboard', label: 'Canvas', icon: LayoutDashboard, hasIndicator: false, feature: 'canvas' as const },
    { path: '/report', label: 'Report', icon: FileText, hasIndicator: false, feature: 'report' as const },
    { path: '/deck', label: 'Deck', icon: Presentation, hasIndicator: false, feature: 'deck' as const },
    { path: '/workload', label: 'Workload', icon: Briefcase, hasIndicator: hasUnreadMentions || hasUnreadAssignments, feature: 'workload' as const },
    { path: '/diligence', label: 'Diligence', icon: ClipboardCheck, hasIndicator: false, feature: 'diligence' as const },
    { path: '/calendar', label: 'Calendar', icon: CalendarDays, hasIndicator: false, feature: 'calendar' as const },
    { path: '/relationships', label: 'Relationships', icon: Users, hasIndicator: false, feature: 'relationships' as const },
    { path: '/messages', label: 'Messages', icon: MessageSquare, hasIndicator: hasUnreadMessages, feature: 'messages' as const },
  ];

  const navItems = isAdmin || isImpersonating
    ? allNavItems
    : allNavItems.filter(item => hasAccess(item.feature) && isPageVisible(item.feature));

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Impersonation Banner - in document flow, pushes content down */}
      <ImpersonationBanner />

      <div className="flex-1 relative overflow-hidden min-h-0">
        {/* Top-left hover-reveal navigation */}
        <div className="fixed top-4 left-4 z-50">
          <TooltipProvider delayDuration={0}>
            <div className="flex flex-col items-center gap-1" onMouseEnter={openMenu} onMouseLeave={closeMenu}>
              {/* Hamburger trigger */}
              <Button variant="ghost" size="icon" className="cursor-default relative">
                <Menu className="h-5 w-5" />
                {(hasUnreadMentions || hasUnreadAssignments) && (
                  <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-red-500" />
                )}
              </Button>

              {/* Onboarding rocket – always visible, between hamburger and nav list */}
              {!allComplete && stages.length > 0 && (
                <OnboardingProgressPopover onOpenStage={handleOpenStage} />
              )}

              {/* Sliding icons container */}
              <div className={cn("flex flex-col gap-1 overflow-hidden transition-all duration-700 ease-out", menuOpen ? "max-h-96" : "max-h-0")}>
                {navItems.map((item, index) => (
                  <Tooltip key={item.path}>
                    <TooltipTrigger asChild>
                      <Link to={item.path}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className={cn(
                            'transition-all duration-500 relative',
                            menuOpen ? 'opacity-100' : 'opacity-0',
                            isActive(item.path) && 'text-primary'
                          )}
                          style={{ transitionDelay: `${index * 50}ms` }}
                        >
                          <item.icon className="h-4 w-4" />
                          {item.hasIndicator && (
                            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-500" />
                          )}
                        </Button>
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent side="right">
                      {item.label}
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
            </div>
          </TooltipProvider>
        </div>

        {/* Notification popover - top right */}
        <div className="fixed top-4 right-4 z-50">
          <NotificationPopover />
        </div>


        {/* Bottom-left settings menu */}
        <div className="fixed bottom-4 left-4 z-50">
          <TooltipProvider delayDuration={0}>
            <div className="flex flex-col-reverse items-center gap-1" onMouseEnter={openSettings} onMouseLeave={closeSettings}>
              {/* Avatar anchor */}
              <Avatar className="h-9 w-9 cursor-default">
                <AvatarImage src={profileAvatarUrl || user?.user_metadata?.avatar_url} alt="Profile" />
                <AvatarFallback className="text-xs bg-muted text-muted-foreground">
                  {user?.user_metadata?.full_name
                    ? user.user_metadata.full_name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
                    : user?.email?.[0]?.toUpperCase() ?? '?'}
                </AvatarFallback>
              </Avatar>

              {/* Hover-reveal icons sliding upward */}
              <div className={cn("flex flex-col gap-1 overflow-hidden transition-all duration-700 ease-out", settingsOpen ? "max-h-40" : "max-h-0")}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link to="/settings/profile">
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn("transition-all duration-500", settingsOpen ? "opacity-100" : "opacity-0")}
                        style={{ transitionDelay: '100ms' }}
                      >
                        <Settings className="h-4 w-4" />
                      </Button>
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="right">Settings</TooltipContent>
                </Tooltip>
                {isAdmin && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link to="/admin">
                        <Button
                          variant="ghost"
                          size="icon"
                        className={cn("transition-all duration-500", settingsOpen ? "opacity-100" : "opacity-0")}
                          style={{ transitionDelay: '50ms' }}
                        >
                          <Shield className="h-4 w-4" />
                        </Button>
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent side="right">Super Admin</TooltipContent>
                  </Tooltip>
                )}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className={cn("transition-all duration-500", settingsOpen ? "opacity-100" : "opacity-0")}
                      style={{ transitionDelay: '0ms' }}
                      onClick={() => signOut()}
                    >
                      <LogOut className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Sign Out</TooltipContent>
                </Tooltip>
              </div>
            </div>
          </TooltipProvider>
        </div>

        <main className="relative p-16 h-full overflow-auto">
          {openStage ? (
            <OnboardingStageOverlay
              key={openStage.id}
              stage={openStage}
              onComplete={handleCompleteAndAdvance}
              onClose={handleCloseOverlay}
            />
          ) : (
            children
          )}
        </main>
        <AbiChatWidget />
      </div>
    </div>
  );
}
