import { LucideIcon } from "lucide-react";

export type SourceType =
  | 'INTERNAL_EVENT'
  | 'WORKLOAD_TASK'
  | 'RELATIONSHIP_REMINDER'
  | 'EXTERNAL_GOOGLE'
  | 'EXTERNAL_MICROSOFT';

export type ConferencingProvider = 'zoom' | 'google_meet';

export interface ConferencingInfo {
  provider: ConferencingProvider;
  url: string;
  meeting_id?: string;
}

export interface CalendarEventParticipant {
  id: string;
  event_id: string;
  company_id: string;
  user_id?: string;
  email: string;
  name?: string;
  status: 'pending' | 'accepted' | 'declined';
  is_organizer: boolean;
  created_at: string;
  updated_at: string;
}

export interface TemporalEntity {
  id: string;
  sourceType: SourceType;
  title: string;
  startAt: Date;
  endAt?: Date;
  allDay: boolean;
  timezone: string;
  status?: string;
  url?: string;
  metadata?: {
    priority?: string;
    assignedTo?: string;
    assignedToName?: string;
    relatedCompanyId?: string;
    relatedCompanyName?: string;
    color?: string;
    description?: string;
    location?: string;
    notes?: string;
    duration_minutes?: number;
    conferencing?: ConferencingInfo;
    attendees?: Array<{
      email: string;
      displayName?: string;
      responseStatus?: 'accepted' | 'declined' | 'tentative' | 'needsAction';
      organizer?: boolean;
      self?: boolean;
    }>;
  };
  isReadOnly: boolean;
}

export interface DateRange {
  start: Date;
  end: Date;
}

export interface TemporalEntityAdapter {
  sourceType: SourceType;
  enabled: boolean;
  displayName: string;
  color: string;
  icon: LucideIcon;
  fetch: (dateRange: DateRange, companyId: string) => Promise<TemporalEntity[]>;
  update?: (id: string, changes: { startAt?: Date; endAt?: Date }) => Promise<void>;
  delete?: (id: string) => Promise<void>;
}

export interface CreateCalendarEventInput {
  title: string;
  description?: string;
  start_at: Date;
  end_at?: Date;
  all_day?: boolean;
  timezone?: string;
  color?: string;
  location?: string;
  notes?: string;
  duration_minutes?: number;
  conferencing?: ConferencingInfo;
  participants?: Array<{ email: string; name?: string; user_id?: string }>;
}

export interface UpdateCalendarEventInput {
  title?: string;
  description?: string;
  start_at?: Date;
  end_at?: Date;
  all_day?: boolean;
  color?: string;
  location?: string;
  notes?: string;
  duration_minutes?: number;
  conferencing?: ConferencingInfo | null;
}

export const DURATION_PRESETS = [
  { label: '15 min', value: 15 },
  { label: '30 min', value: 30 },
  { label: '45 min', value: 45 },
  { label: '1 hour', value: 60 },
  { label: '1.5 hours', value: 90 },
  { label: '2 hours', value: 120 },
  { label: '3 hours', value: 180 },
  { label: '4 hours', value: 240 },
] as const;
