import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import type { TemporalEntity, TemporalEntityAdapter, DateRange, SourceType } from "@/types/calendar";
import { internalEventsAdapter } from "@/components/calendar/adapters/internalEventsAdapter";
import { workloadTasksAdapter } from "@/components/calendar/adapters/workloadTasksAdapter";
import { remindersAdapter } from "@/components/calendar/adapters/remindersAdapter";
import { googleCalendarAdapter } from "@/components/calendar/adapters/externalCalendarAdapters";
import { useGoogleCalendarConnection } from "@/hooks/useGoogleCalendarConnection";

const ENABLED_SOURCES_KEY = "calendar-enabled-sources-abifound";
const SOURCE_COLORS_KEY = "calendar-source-colors-abifound";

const INTERNAL_ADAPTERS: TemporalEntityAdapter[] = [
  internalEventsAdapter,
  workloadTasksAdapter,
  remindersAdapter,
];

export interface SourceFilter {
  sourceType: SourceType;
  displayName: string;
  color: string;
  enabled: boolean;
}

const DEFAULT_SOURCE_COLORS: Record<string, string> = {
  INTERNAL_EVENT: "hsl(142 71% 45%)",
  WORKLOAD_TASK: "hsl(45 93% 47%)",
  RELATIONSHIP_REMINDER: "hsl(25 95% 53%)",
  EXTERNAL_GOOGLE: "hsl(217 91% 60%)",
};

const DEFAULT_ENABLED: SourceType[] = ["INTERNAL_EVENT", "WORKLOAD_TASK", "RELATIONSHIP_REMINDER"];

export function useTemporalEntityRegistry(dateRange: DateRange) {
  const { company } = useAuth();
  const queryClient = useQueryClient();
  const companyId = company?.id;
  const { isConnected: hasGoogleConnection } = useGoogleCalendarConnection();

  const allAdapters = useMemo(() => {
    return [...INTERNAL_ADAPTERS, googleCalendarAdapter];
  }, []);

  const [sourceColors, setSourceColors] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem(SOURCE_COLORS_KEY);
    if (saved) {
      try { return JSON.parse(saved); } catch { return DEFAULT_SOURCE_COLORS; }
    }
    return DEFAULT_SOURCE_COLORS;
  });

  const [enabledSources, setEnabledSources] = useState<Set<SourceType>>(() => {
    const saved = localStorage.getItem(ENABLED_SOURCES_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as SourceType[];
        return new Set(parsed);
      } catch { /* fall through */ }
    }
    return new Set(DEFAULT_ENABLED);
  });

  // Auto-enable Google Calendar once when first connected
  const hasAutoEnabledRef = useRef(false);
  useEffect(() => {
    if (hasGoogleConnection && !hasAutoEnabledRef.current) {
      hasAutoEnabledRef.current = true;
      const saved = localStorage.getItem(ENABLED_SOURCES_KEY);
      if (!saved || !JSON.parse(saved).includes("EXTERNAL_GOOGLE")) {
        setEnabledSources(prev => {
          const next = new Set(prev);
          next.add("EXTERNAL_GOOGLE");
          return next;
        });
      }
    }
  }, [hasGoogleConnection]);

  useEffect(() => {
    localStorage.setItem(ENABLED_SOURCES_KEY, JSON.stringify([...enabledSources]));
  }, [enabledSources]);

  const pendingUpdatesRef = useRef<Map<string, TemporalEntity>>(new Map());

  const sourceFilters: SourceFilter[] = useMemo(() =>
    allAdapters.map(adapter => ({
      sourceType: adapter.sourceType,
      displayName: adapter.displayName,
      color: sourceColors[adapter.sourceType] || adapter.color,
      enabled: enabledSources.has(adapter.sourceType),
    })),
    [enabledSources, allAdapters, sourceColors]
  );

  const toggleSource = useCallback((sourceType: SourceType) => {
    setEnabledSources(prev => {
      const next = new Set(prev);
      if (next.has(sourceType)) {
        next.delete(sourceType);
      } else {
        next.add(sourceType);
      }
      return next;
    });
  }, []);

  const { data: entities = [], isLoading, error } = useQuery({
    queryKey: [
      "temporal-entities",
      companyId,
      dateRange.start.toISOString(),
      dateRange.end.toISOString(),
      Array.from(enabledSources).sort().join(","),
    ],
    queryFn: async () => {
      if (!companyId) return [];

      const enabledAdapters = allAdapters.filter(
        adapter => enabledSources.has(adapter.sourceType)
      );

      const results = await Promise.all(
        enabledAdapters.map(adapter =>
          adapter.fetch(dateRange, companyId).catch(err => {
            console.error(`Error fetching ${adapter.sourceType}:`, err);
            return [] as TemporalEntity[];
          })
        )
      );

      return results.flat().sort((a, b) =>
        a.startAt.getTime() - b.startAt.getTime()
      );
    },
    enabled: !!companyId && enabledSources.size > 0,
  });

  const updateEntity = useCallback(async (
    entity: TemporalEntity,
    changes: { startAt?: Date; endAt?: Date }
  ) => {
    const adapter = allAdapters.find(a => a.sourceType === entity.sourceType);

    if (!adapter?.update) {
      console.warn(`No update handler for ${entity.sourceType}`);
      return false;
    }

    const originalEntity = { ...entity };
    pendingUpdatesRef.current.set(entity.id, originalEntity);

    const queryKey = [
      "temporal-entities",
      companyId,
      dateRange.start.toISOString(),
      dateRange.end.toISOString(),
      Array.from(enabledSources).sort().join(","),
    ];

    queryClient.setQueryData<TemporalEntity[]>(queryKey, (old) => {
      if (!old) return old;
      return old.map(e =>
        e.id === entity.id
          ? { ...e, startAt: changes.startAt ?? e.startAt, endAt: changes.endAt ?? e.endAt }
          : e
      );
    });

    try {
      await adapter.update(entity.id, changes);
      pendingUpdatesRef.current.delete(entity.id);
      queryClient.invalidateQueries({ queryKey: ["temporal-entities"] });
      return true;
    } catch (error) {
      console.error("Error updating entity:", error);
      const original = pendingUpdatesRef.current.get(entity.id);
      if (original) {
        queryClient.setQueryData<TemporalEntity[]>(queryKey, (old) => {
          if (!old) return old;
          return old.map(e => e.id === entity.id ? original : e);
        });
        pendingUpdatesRef.current.delete(entity.id);
      }
      return false;
    }
  }, [queryClient, companyId, dateRange, enabledSources, allAdapters]);

  const setSourceColor = useCallback((sourceType: SourceType, color: string) => {
    setSourceColors(prev => {
      const next = { ...prev, [sourceType]: color };
      localStorage.setItem(SOURCE_COLORS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const coloredEntities = useMemo(() => {
    return entities.map(entity => {
      const adapter = allAdapters.find(a => a.sourceType === entity.sourceType);
      const resolvedColor = sourceColors[entity.sourceType] || adapter?.color || "hsl(var(--primary))";
      return {
        ...entity,
        metadata: { ...entity.metadata, color: resolvedColor },
      };
    });
  }, [entities, sourceColors, allAdapters]);

  return {
    entities: coloredEntities,
    isLoading,
    error,
    sourceFilters,
    toggleSource,
    enabledSources,
    updateEntity,
    setSourceColor,
  };
}
