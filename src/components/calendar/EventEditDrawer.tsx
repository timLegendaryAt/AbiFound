import { useState, useEffect, useRef } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { format, addMinutes, setHours, setMinutes } from "date-fns";
import { formatTimeRange } from "@/lib/formatTimeRange";
import { Calendar, Clock, MapPin, Trash2, ExternalLink, Users, Video, FileText, StickyNote, User, Check, HelpCircle, X } from "lucide-react";
import { DurationSelector } from "./DurationSelector";
import { ParticipantPicker, type StagedParticipant } from "./ParticipantPicker";
import { ConferencingSelector } from "./ConferencingSelector";
import { useEventParticipants } from "@/hooks/useEventParticipants";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TemporalEntity, ConferencingInfo, UpdateCalendarEventInput, CreateCalendarEventInput } from "@/types/calendar";

type CalendarTarget = "local" | "google";

interface EventEditDrawerProps {
  entity: TemporalEntity | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate?: (id: string, changes: UpdateCalendarEventInput) => void;
  onDelete?: (id: string) => void;
  isDeleting?: boolean;
  isUpdating?: boolean;
  // Create mode props
  isCreating?: boolean;
  initialDate?: Date;
  initialHour?: number;
  onCreateInternal?: (input: CreateCalendarEventInput) => void;
  onCreateGoogle?: (input: CreateCalendarEventInput) => void;
  isGoogleConnected?: boolean;
  isCreatingEvent?: boolean;
}

const TIME_OPTIONS = Array.from({ length: 96 }, (_, i) => {
  const hours = Math.floor(i / 4);
  const minutes = (i % 4) * 15;
  const date = setMinutes(setHours(new Date(), hours), minutes);
  return {
    value: `${hours}:${minutes}`,
    label: format(date, "h:mm a"),
    hours,
    minutes,
  };
});

const getSourceLabel = (sourceType: string) => {
  switch (sourceType) {
    case "INTERNAL_EVENT": return "Calendar Event";
    case "EXTERNAL_GOOGLE": return "Google Calendar";
    case "WORKLOAD_TASK": return "Workload Task";
    case "RELATIONSHIP_REMINDER": return "Reminder";
    default: return sourceType;
  }
};

export function EventEditDrawer({
  entity,
  open,
  onOpenChange,
  onUpdate,
  onDelete,
  isDeleting,
  isUpdating,
  isCreating,
  initialDate,
  initialHour,
  onCreateInternal,
  onCreateGoogle,
  isGoogleConnected,
  isCreatingEvent,
}: EventEditDrawerProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [isEditingLocation, setIsEditingLocation] = useState(false);
  const [isEditingNotes, setIsEditingNotes] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState<number | undefined>();
  const [conferencing, setConferencing] = useState<ConferencingInfo | undefined>();
  const [calendarTarget, setCalendarTarget] = useState<CalendarTarget>("local");
  const [stagedParticipants, setStagedParticipants] = useState<StagedParticipant[]>([]);

  const { participants, addParticipant, removeParticipant, isAdding } =
    useEventParticipants(entity?.id);

  useEffect(() => {
    if (open) {
      if (isCreating && !entity) {
        const defaultDate = initialDate || new Date();
        const hour = initialHour ?? 9;
        setTitle("");
        setDescription("");
        setLocation("");
        setNotes("");
        setStartDate(defaultDate);
        setStartTime(`${hour}:0`);
        setEndTime(`${hour + 1}:0`);
        setAllDay(false);
        setDurationMinutes(60);
        setConferencing(undefined);
        setStagedParticipants([]);
        setIsEditingTitle(false);
        setIsEditingDescription(false);
        setIsEditingLocation(false);
        setIsEditingNotes(false);
        setCalendarTarget(isGoogleConnected ? "google" : "local");
      } else if (entity) {
        setTitle(entity.title);
        setDescription(entity.metadata?.description || "");
        setLocation(entity.metadata?.location || "");
        setNotes(entity.metadata?.notes || "");
        setStartDate(entity.startAt);
        setStartTime(`${entity.startAt.getHours()}:${entity.startAt.getMinutes()}`);
        if (entity.endAt) {
          setEndTime(`${entity.endAt.getHours()}:${entity.endAt.getMinutes()}`);
        }
        setAllDay(entity.allDay || false);
        setDurationMinutes(entity.metadata?.duration_minutes);
        setConferencing(entity.metadata?.conferencing);
        setIsEditingTitle(false);
        setIsEditingDescription(false);
        setIsEditingLocation(false);
        setIsEditingNotes(false);
        setCalendarTarget(entity.sourceType === "EXTERNAL_GOOGLE" ? "google" : "local");
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isCreating, entity, initialDate, initialHour, isGoogleConnected]);

  const isCreateMode = isCreating && !entity;
  const isGoogleEvent = entity?.sourceType === "EXTERNAL_GOOGLE";
  const googleParticipants = isGoogleEvent ? (entity?.metadata?.attendees || []) : [];
  const canEdit = isCreateMode || ((entity?.sourceType === "INTERNAL_EVENT" || entity?.sourceType === "EXTERNAL_GOOGLE") && !entity?.isReadOnly);
  const canDelete = !isCreateMode && (entity?.sourceType === "INTERNAL_EVENT" || entity?.sourceType === "EXTERNAL_GOOGLE") && !entity?.isReadOnly;
  const hasDeepLink = entity?.url && entity?.sourceType !== "INTERNAL_EVENT" && entity?.sourceType !== "EXTERNAL_GOOGLE";

  const handleUpdate = (changes: UpdateCalendarEventInput) => {
    if (onUpdate && canEdit && entity) {
      onUpdate(entity.id, changes);
    }
  };

  const handleTitleSave = () => {
    if (!isCreateMode && title !== entity?.title) handleUpdate({ title });
    setIsEditingTitle(false);
  };

  const handleDescriptionSave = () => {
    if (!isCreateMode && description !== (entity?.metadata?.description || "")) handleUpdate({ description });
    setIsEditingDescription(false);
  };

  const handleLocationSave = () => {
    if (!isCreateMode && location !== (entity?.metadata?.location || "")) handleUpdate({ location });
    setIsEditingLocation(false);
  };

  const handleNotesSave = () => {
    if (!isCreateMode && notes !== (entity?.metadata?.notes || "")) handleUpdate({ notes });
    setIsEditingNotes(false);
  };

  const handleDateChange = (date: Date | undefined) => {
    if (!date) return;
    setStartDate(date);
    if (!isCreateMode && entity) {
      const newStart = setMinutes(setHours(date, entity.startAt.getHours()), entity.startAt.getMinutes());
      let newEnd: Date | undefined;
      if (durationMinutes) {
        newEnd = addMinutes(newStart, durationMinutes);
      } else if (entity.endAt) {
        const duration = entity.endAt.getTime() - entity.startAt.getTime();
        newEnd = new Date(newStart.getTime() + duration);
      }
      handleUpdate({ start_at: newStart, end_at: newEnd });
    }
  };

  const handleStartTimeChange = (timeStr: string) => {
    const [hours, minutes] = timeStr.split(":").map(Number);
    setStartTime(timeStr);
    if (!isCreateMode && entity) {
      const newStart = setMinutes(setHours(startDate || entity.startAt, hours), minutes);
      let newEnd: Date | undefined;
      if (durationMinutes) {
        newEnd = addMinutes(newStart, durationMinutes);
      } else if (entity.endAt) {
        const duration = entity.endAt.getTime() - entity.startAt.getTime();
        newEnd = new Date(newStart.getTime() + duration);
      }
      handleUpdate({ start_at: newStart, end_at: newEnd, duration_minutes: durationMinutes });
    }
  };

  const handleEndTimeChange = (timeStr: string) => {
    setEndTime(timeStr);
    if (!isCreateMode && entity) {
      const [hours, minutes] = timeStr.split(":").map(Number);
      const newEnd = setMinutes(setHours(startDate || entity.startAt, hours), minutes);
      const newDuration = Math.round((newEnd.getTime() - entity.startAt.getTime()) / 60000);
      setDurationMinutes(newDuration > 0 ? newDuration : undefined);
      handleUpdate({ end_at: newEnd, duration_minutes: newDuration > 0 ? newDuration : undefined });
    }
  };

  const handleDurationChange = (minutes: number) => {
    setDurationMinutes(minutes);
    if (!isCreateMode && entity) {
      const newEnd = addMinutes(entity.startAt, minutes);
      handleUpdate({ duration_minutes: minutes, end_at: newEnd });
    }
  };

  const handleConferencingChange = (info: ConferencingInfo | null) => {
    setConferencing(info || undefined);
    if (!isCreateMode) handleUpdate({ conferencing: info });
  };

  const handleAddParticipant = (data: { user_id?: string; email: string; name?: string }) => {
    if (entity) addParticipant({ event_id: entity.id, ...data });
  };

  const handleCreate = () => {
    if (!title.trim() || !startDate) return;
    const [startHours, startMinutes] = startTime.split(":").map(Number);
    const [endHours, endMinutes] = endTime.split(":").map(Number);

    const start_at = allDay
      ? new Date(new Date(startDate).setHours(0, 0, 0, 0))
      : setMinutes(setHours(new Date(startDate), startHours), startMinutes);
    const end_at = allDay
      ? new Date(new Date(startDate).setHours(23, 59, 59, 999))
      : setMinutes(setHours(new Date(startDate), endHours), endMinutes);

    const eventInput: CreateCalendarEventInput = {
      title: title.trim(),
      description: description.trim() || undefined,
      location: location.trim() || undefined,
      start_at,
      end_at,
      all_day: allDay,
      participants: stagedParticipants.length > 0 ? stagedParticipants : undefined,
    };

    if (calendarTarget === "google" && onCreateGoogle) {
      onCreateGoogle(eventInput);
    } else if (onCreateInternal) {
      onCreateInternal(eventInput);
    }

    onOpenChange(false);
  };

  if (!open) return null;
  if (!isCreateMode && !entity) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[400px] sm:w-[540px] overflow-y-auto" aria-describedby={undefined}>
        <SheetHeader>
          {isCreateMode ? (
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add title"
              autoFocus
              className="text-xl font-semibold border-0 px-0 focus-visible:ring-0 placeholder:text-muted-foreground"
            />
          ) : isEditingTitle && canEdit ? (
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={handleTitleSave}
              onKeyDown={(e) => e.key === "Enter" && handleTitleSave()}
              autoFocus
              className="text-xl font-semibold"
            />
          ) : (
            <SheetTitle
              className={`text-xl ${canEdit ? "cursor-pointer hover:bg-muted/50 rounded px-2 py-1 -mx-2" : ""}`}
              onClick={() => canEdit && setIsEditingTitle(true)}
            >
              {entity?.title}
            </SheetTitle>
          )}
          {!isCreateMode && entity && entity.sourceType !== "INTERNAL_EVENT" && (
            <p className="text-xs text-muted-foreground">{getSourceLabel(entity.sourceType)}</p>
          )}
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Calendar Selector */}
          <div className="space-y-2">
            <Select
              value={calendarTarget}
              onValueChange={(v) => setCalendarTarget(v as CalendarTarget)}
              disabled={!isCreateMode}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[150]">
                <SelectItem value="local">Local Calendar</SelectItem>
                {(isGoogleConnected || calendarTarget === "google") && (
                  <SelectItem value="google">Google Calendar</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* All Day Toggle */}
          <div className="flex items-center justify-between">
            <span className="text-sm">All day</span>
            <Switch
              checked={allDay}
              onCheckedChange={(checked) => {
                setAllDay(checked);
                if (!isCreateMode && entity) handleUpdate({ all_day: checked });
              }}
              disabled={!canEdit}
            />
          </div>

          {/* Date & Time */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
              {canEdit ? (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-auto py-1 px-2 font-normal">
                      {startDate ? format(startDate, "EEEE, MMMM d, yyyy") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 z-[150]" align="start">
                    <CalendarComponent
                      mode="single"
                      selected={startDate}
                      onSelect={handleDateChange}
                      initialFocus
                      className="pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
              ) : (
                <span className="text-sm">
                  {entity && format(entity.startAt, "EEEE, MMMM d, yyyy")}
                </span>
              )}
            </div>

            {(!allDay && (isCreateMode || !entity?.allDay)) && (
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                {canEdit ? (
                  <div className="flex items-center gap-2">
                    <Select value={startTime} onValueChange={handleStartTimeChange}>
                      <SelectTrigger className="w-[110px] h-8">
                        <SelectValue placeholder="Start" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[200px] z-[150]">
                        {TIME_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span className="text-muted-foreground">-</span>
                    <Select value={endTime} onValueChange={handleEndTimeChange}>
                      <SelectTrigger className="w-[110px] h-8">
                        <SelectValue placeholder="End" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[200px] z-[150]">
                        {TIME_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <span className="text-sm">
                    {entity && formatTimeRange(entity.startAt, entity.endAt)}
                  </span>
                )}
              </div>
            )}

            {canEdit && !allDay && (
              <div className="flex items-center gap-3 pl-7">
                <DurationSelector
                  value={durationMinutes}
                  onChange={handleDurationChange}
                  disabled={isUpdating}
                />
              </div>
            )}
          </div>

          {/* Location */}
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
              {(isEditingLocation || isCreateMode) && canEdit ? (
                isCreateMode ? (
                  <span
                    className="text-sm cursor-pointer hover:bg-muted/50 rounded px-2 py-1 -mx-2 text-muted-foreground flex-1"
                    onClick={() => setIsEditingLocation(true)}
                  >
                    {isEditingLocation ? (
                      <Input
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        onBlur={() => setIsEditingLocation(false)}
                        autoFocus
                        placeholder="Add location"
                        className="h-8"
                      />
                    ) : (
                      location || "Add location"
                    )}
                  </span>
                ) : (
                  <Input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    onBlur={handleLocationSave}
                    onKeyDown={(e) => e.key === "Enter" && handleLocationSave()}
                    autoFocus
                    placeholder="Add location"
                    className="h-8"
                  />
                )
              ) : (
                <span
                  className={`text-sm ${canEdit ? "cursor-pointer hover:bg-muted/50 rounded px-2 py-1 -mx-2" : ""} ${!location ? "text-muted-foreground" : ""}`}
                  onClick={() => canEdit && setIsEditingLocation(true)}
                >
                  {location || (canEdit ? "Add location" : "No location")}
                </span>
              )}
            </div>
          </div>

          {/* Participants - in create mode (staged), edit mode (DB), or Google event (read-only from Google) */}
          {isCreateMode ? (
            <div className="flex items-start gap-3">
              <Users className="h-4 w-4 text-muted-foreground shrink-0 mt-2" />
              <ParticipantPicker
                staged={stagedParticipants}
                onAdd={(data) => setStagedParticipants(prev => [...prev, data])}
                onRemove={() => {}}
                onStagedRemove={(email) => setStagedParticipants(prev => prev.filter(p => p.email !== email))}
              />
            </div>
          ) : !isCreateMode && isGoogleEvent && googleParticipants.length > 0 ? (
            <div className="flex items-start gap-3">
              <Users className="h-4 w-4 text-muted-foreground shrink-0 mt-2" />
              <div className="flex flex-wrap gap-2">
                {googleParticipants.map((attendee) => {
                  const statusClass =
                    attendee.responseStatus === "accepted"
                      ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                      : attendee.responseStatus === "declined"
                      ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                      : "bg-muted text-muted-foreground";
                  return (
                    <Badge
                      key={attendee.email}
                      variant="secondary"
                      className={`flex items-center gap-1 ${statusClass}`}
                    >
                      {attendee.responseStatus === "accepted" ? (
                        <Check className="h-3 w-3 shrink-0" />
                      ) : attendee.responseStatus === "declined" ? (
                        <X className="h-3 w-3 shrink-0" />
                      ) : (
                        <HelpCircle className="h-3 w-3 shrink-0" />
                      )}
                      <span className="max-w-[150px] truncate">
                        {attendee.displayName || attendee.email}
                      </span>
                      {attendee.organizer && (
                        <span className="text-xs opacity-60 shrink-0">(organizer)</span>
                      )}
                    </Badge>
                  );
                })}
              </div>
            </div>
          ) : !isCreateMode && !isGoogleEvent && canEdit && entity ? (
            <div className="flex items-start gap-3">
              <Users className="h-4 w-4 text-muted-foreground shrink-0 mt-2" />
              <ParticipantPicker
                participants={participants}
                onAdd={handleAddParticipant}
                onRemove={removeParticipant}
                disabled={isUpdating}
                isAdding={isAdding}
              />
            </div>
          ) : null}

          {/* Conferencing - Only in edit mode */}
          {!isCreateMode && canEdit && (
            <div className="flex items-center gap-3">
              <Video className="h-4 w-4 text-muted-foreground shrink-0" />
              <ConferencingSelector
                value={conferencing}
                onChange={handleConferencingChange}
                disabled={isUpdating}
              />
            </div>
          )}

          {/* Description */}
          <div className="flex items-start gap-3">
            <FileText className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
            {isEditingDescription && canEdit ? (
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={isCreateMode ? () => setIsEditingDescription(false) : handleDescriptionSave}
                autoFocus
                placeholder="Add description"
                rows={2}
                className="flex-1 min-h-0"
              />
            ) : (
              <span
                className={`text-sm flex-1 ${canEdit ? "cursor-pointer hover:bg-muted/50 rounded px-2 py-1 -mx-2" : ""} ${!description ? "text-muted-foreground" : ""}`}
                onClick={() => canEdit && setIsEditingDescription(true)}
              >
                {description || (canEdit ? "Description" : "No description")}
              </span>
            )}
          </div>

          {/* Notes */}
          <div className="flex items-start gap-3">
            <StickyNote className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
            {isEditingNotes && canEdit ? (
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={isCreateMode ? () => setIsEditingNotes(false) : handleNotesSave}
                autoFocus
                placeholder="Add notes"
                rows={2}
                className="flex-1 min-h-0"
              />
            ) : (
              <span
                className={`text-sm flex-1 ${canEdit ? "cursor-pointer hover:bg-muted/50 rounded px-2 py-1 -mx-2" : ""} ${!notes ? "text-muted-foreground" : ""}`}
                onClick={() => canEdit && setIsEditingNotes(true)}
              >
                {notes || (canEdit ? "Notes" : "No notes")}
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-4">
            {isCreateMode ? (
              <>
                <Button
                  variant="outline"
                  className="flex-1 rounded-full"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 rounded-full"
                  onClick={handleCreate}
                  disabled={!title.trim() || isCreatingEvent}
                >
                  {isCreatingEvent ? "Creating..." : "Create"}
                </Button>
              </>
            ) : (
              <>
                {hasDeepLink && entity && (
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => onOpenChange(false)}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    View Source
                  </Button>
                )}
                {canDelete && onDelete && entity && (
                  <Button
                    variant="destructive"
                    onClick={() => onDelete(entity.id)}
                    disabled={isDeleting}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    {isDeleting ? "Deleting..." : "Delete"}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
