import { useState, useCallback, useMemo, useEffect } from 'react';
import {
  startOfWeek, endOfWeek, startOfMonth, endOfMonth, addDays, subDays,
  format
} from 'date-fns';
import { AppLayout } from '@/components/AppLayout';
import { CalendarSidebar } from '@/components/calendar/CalendarSidebar';
import { CalendarHeader } from '@/components/calendar/CalendarHeader';
import { CalendarGrid } from '@/components/calendar/CalendarGrid';
import { CalendarSettingsDialog } from '@/components/calendar/CalendarSettingsDialog';
import { CalendarErrorBoundary } from '@/components/calendar/CalendarErrorBoundary';
import { EventEditDrawer } from '@/components/calendar/EventEditDrawer';
import { useTemporalEntityRegistry } from '@/hooks/useTemporalEntityRegistry';
import { useCalendarEvents } from '@/hooks/useCalendarEvents';
import { useGoogleCalendarConnection } from '@/hooks/useGoogleCalendarConnection';
import { useGoogleCalendarEvents } from '@/hooks/useGoogleCalendarEvents';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { TemporalEntity, DateRange, UpdateCalendarEventInput, CreateCalendarEventInput } from '@/types/calendar';
import type { CalendarView } from '@/components/calendar/CalendarGrid';

const notifyUsers = async (
  userIds: (string | null)[],
  title: string,
  content: string,
  refType: string,
  refId: string,
) => {
  const { data: { user } } = await supabase.auth.getUser();
  const others = userIds.filter((id): id is string => !!id && id !== user?.id);
  if (others.length === 0) return;
  await supabase.from('notifications').insert(
    others.map(uid => ({
      user_id: uid,
      title,
      content,
      type: 'schedule_change',
      reference_type: refType,
      reference_id: refId,
    }))
  );
};

function getDateRangeForView(view: CalendarView, currentDate: Date): DateRange {
  if (view === 'day') {
    return {
      start: startOfWeek(subDays(currentDate, 1), { weekStartsOn: 1 }),
      end: addDays(currentDate, 1),
    };
  }
  if (view === 'month') {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    return {
      start: startOfWeek(monthStart, { weekStartsOn: 1 }),
      end: endOfWeek(monthEnd, { weekStartsOn: 1 }),
    };
  }
  // week or agenda
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
  return { start: weekStart, end: weekEnd };
}

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [currentView, setCurrentView] = useState<CalendarView>('week');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<TemporalEntity | null>(null);
  const [isCreatingMode, setIsCreatingMode] = useState(false);
  const [defaultSlot, setDefaultSlot] = useState<{ date: Date; hour?: number } | null>(null);

  const dateRange: DateRange = useMemo(() => getDateRangeForView(currentView, currentDate), [currentView, currentDate]);

  const { entities, isLoading, sourceFilters, toggleSource, updateEntity, setSourceColor } =
    useTemporalEntityRegistry(dateRange);

  const { createEvent, updateEvent, deleteEvent, isCreating, isUpdating, isDeleting } =
    useCalendarEvents(dateRange);

  const { isConnected: isGoogleConnected } = useGoogleCalendarConnection();
  const { createGoogleEvent, updateGoogleEvent, deleteGoogleEvent, isCreatingGoogle, isUpdatingGoogle, isDeletingGoogle } =
    useGoogleCalendarEvents();

  // Handle google_connected param from OAuth callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('google_connected') === 'true') {
      toast.success('Google Calendar connected!');
      window.history.replaceState({}, '', '/calendar');
    }
    const err = params.get('error');
    if (err) {
      toast.error(`Google Calendar error: ${err}`);
      window.history.replaceState({}, '', '/calendar');
    }
  }, []);

  const filteredEntities = useMemo(() => {
    if (!searchQuery.trim()) return entities;
    const q = searchQuery.toLowerCase();
    return entities.filter(e =>
      e.title.toLowerCase().includes(q) ||
      e.metadata?.description?.toLowerCase().includes(q) ||
      e.metadata?.location?.toLowerCase().includes(q)
    );
  }, [entities, searchQuery]);

  const handleSlotClick = useCallback((date: Date, hour?: number) => {
    setSelectedEntity(null);
    setDefaultSlot({ date, hour });
    setIsCreatingMode(true);
    setDrawerOpen(true);
  }, []);

  const handleEventClick = useCallback((entity: TemporalEntity) => {
    setSelectedEntity(entity);
    setDefaultSlot(null);
    setIsCreatingMode(false);
    setDrawerOpen(true);
  }, []);

  const handleNewEvent = useCallback(() => {
    setSelectedEntity(null);
    setDefaultSlot({ date: new Date() });
    setIsCreatingMode(true);
    setDrawerOpen(true);
  }, []);

  const handleDrawerClose = useCallback((open: boolean) => {
    setDrawerOpen(open);
    if (!open) {
      setSelectedEntity(null);
      setDefaultSlot(null);
      setIsCreatingMode(false);
    }
  }, []);

  const handleEventUpdate = useCallback(async (
    entity: TemporalEntity,
    changes: { startAt?: Date; endAt?: Date }
  ): Promise<boolean> => {
    const success = await updateEntity(entity, changes);
    if (success && entity.sourceType === 'INTERNAL_EVENT') {
      toast.success(`Event moved to ${changes.startAt ? format(changes.startAt, 'EEE h:mm a') : 'new time'}`);
    }
    return success;
  }, [updateEntity]);

  const handleUpdate = useCallback((id: string, changes: UpdateCalendarEventInput) => {
    if (selectedEntity?.sourceType === 'EXTERNAL_GOOGLE') {
      updateGoogleEvent({ eventId: id, changes: {
        title: changes.title,
        description: changes.description,
        location: changes.location,
        startAt: changes.start_at,
        endAt: changes.end_at,
        allDay: changes.all_day,
      }});
    } else {
      updateEvent({ id, ...changes });
    }
  }, [selectedEntity, updateEvent, updateGoogleEvent]);

  const handleDelete = useCallback((id: string) => {
    if (selectedEntity?.sourceType === 'EXTERNAL_GOOGLE') {
      deleteGoogleEvent(id, {
        onSuccess: () => { setDrawerOpen(false); setSelectedEntity(null); },
      });
    } else {
      deleteEvent(id, {
        onSuccess: () => { setDrawerOpen(false); setSelectedEntity(null); },
      });
    }
  }, [selectedEntity, deleteEvent, deleteGoogleEvent]);

  const handleCreateInternal = useCallback((input: CreateCalendarEventInput) => {
    createEvent(input, {
      onSuccess: () => { setDrawerOpen(false); setSelectedEntity(null); setIsCreatingMode(false); },
    });
  }, [createEvent]);

  const handleCreateGoogle = useCallback((input: CreateCalendarEventInput) => {
    createGoogleEvent(input, {
      onSuccess: () => { setDrawerOpen(false); setSelectedEntity(null); setIsCreatingMode(false); },
    });
  }, [createGoogleEvent]);

  return (
    <AppLayout>
      <div className="h-[calc(100vh-128px)] flex bg-background rounded-3xl border overflow-hidden">
        <CalendarSidebar
          sourceFilters={sourceFilters}
          onSourceToggle={toggleSource}
          onSourceColorChange={setSourceColor}
          onNewEvent={handleNewEvent}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenSettings={() => setShowSettingsDialog(true)}
        />
        <div className="flex-1 flex flex-col overflow-hidden">
          <CalendarHeader
            currentView={currentView}
            onViewChange={setCurrentView}
            currentDate={currentDate}
            onDateChange={setCurrentDate}
            onNewEvent={handleNewEvent}
          />
          <CalendarErrorBoundary>
            <CalendarGrid
              view={currentView}
              currentDate={currentDate}
              entities={filteredEntities}
              isLoading={isLoading}
              onSlotClick={handleSlotClick}
              onEventClick={handleEventClick}
              onEventUpdate={handleEventUpdate}
            />
          </CalendarErrorBoundary>
        </div>
      </div>

      <EventEditDrawer
        open={drawerOpen}
        onOpenChange={handleDrawerClose}
        entity={selectedEntity}
        isCreating={isCreatingMode}
        initialDate={defaultSlot?.date}
        initialHour={defaultSlot?.hour}
        onCreateInternal={handleCreateInternal}
        onCreateGoogle={handleCreateGoogle}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
        isGoogleConnected={isGoogleConnected}
        isCreatingEvent={isCreating || isCreatingGoogle}
        isUpdating={isUpdating || isUpdatingGoogle}
        isDeleting={isDeleting || isDeletingGoogle}
      />

      <CalendarSettingsDialog
        open={showSettingsDialog}
        onOpenChange={setShowSettingsDialog}
      />
    </AppLayout>
  );
}
