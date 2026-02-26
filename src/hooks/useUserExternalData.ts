import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface UserExternalData {
  id: string;
  user_id: string;
  company_id: string | null;
  source: string;
  data_type: string;
  field_label: string | null;
  field_value: unknown;
  stage_name: string | null;
  external_id: string | null;
  version: number | null;
  synced_at: string;
  created_at: string;
  updated_at: string;
}

interface UseUserExternalDataReturn {
  data: UserExternalData[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

// Fetch external data by user_id
export function useUserExternalData(userId: string | undefined): UseUserExternalDataReturn {
  const { toast } = useToast();
  const [data, setData] = useState<UserExternalData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    if (!userId) {
      setData([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { data: externalData, error: fetchError } = await supabase
        .from('user_external_data')
        .select('*')
        .eq('user_id', userId)
        .order('synced_at', { ascending: false });

      if (fetchError) throw fetchError;

      setData(externalData || []);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch external data';
      console.error('Error fetching user external data:', err);
      setError(errorMessage);
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [userId]);

  return {
    data,
    isLoading,
    error,
    refetch: fetchData,
  };
}

// Fetch external data by company_id (new architecture)
export function useCompanyExternalData(companyId: string | undefined): UseUserExternalDataReturn {
  const { toast } = useToast();
  const [data, setData] = useState<UserExternalData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    if (!companyId) {
      setData([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { data: externalData, error: fetchError } = await supabase
        .from('user_external_data')
        .select('*')
        .eq('company_id', companyId)
        .order('synced_at', { ascending: false });

      if (fetchError) throw fetchError;

      setData(externalData || []);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch external data';
      console.error('Error fetching company external data:', err);
      setError(errorMessage);
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [companyId]);

  return {
    data,
    isLoading,
    error,
    refetch: fetchData,
  };
}

// Group external data by source and stage
export function groupExternalDataBySource(data: UserExternalData[]) {
  const grouped: Record<string, Record<string, UserExternalData[]>> = {};

  data.forEach((item) => {
    const source = item.source || 'unknown';
    const stage = item.stage_name || 'General';

    if (!grouped[source]) {
      grouped[source] = {};
    }
    if (!grouped[source][stage]) {
      grouped[source][stage] = [];
    }
    grouped[source][stage].push(item);
  });

  return grouped;
}
