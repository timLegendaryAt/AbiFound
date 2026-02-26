-- Create table to track assignment read status
CREATE TABLE public.task_assignment_reads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  task_id UUID REFERENCES public.workload_tasks(id) ON DELETE CASCADE NOT NULL,
  user_id UUID NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(task_id, user_id)
);

-- Enable RLS
ALTER TABLE public.task_assignment_reads ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view their own assignment reads"
  ON public.task_assignment_reads FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own assignment reads"
  ON public.task_assignment_reads FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own assignment reads"
  ON public.task_assignment_reads FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own assignment reads"
  ON public.task_assignment_reads FOR DELETE
  USING (auth.uid() = user_id);

-- Create trigger function to auto-create assignment records
CREATE OR REPLACE FUNCTION public.handle_task_assignment()
RETURNS TRIGGER AS $$
BEGIN
  -- If assigned_to changed and is not null
  IF (TG_OP = 'UPDATE' AND NEW.assigned_to IS NOT NULL AND 
      (OLD.assigned_to IS NULL OR OLD.assigned_to != NEW.assigned_to)) THEN
    INSERT INTO public.task_assignment_reads (task_id, user_id)
    VALUES (NEW.id, NEW.assigned_to)
    ON CONFLICT (task_id, user_id) 
    DO UPDATE SET read_at = NULL, created_at = NOW();
  END IF;
  
  -- For new tasks with assignment
  IF (TG_OP = 'INSERT' AND NEW.assigned_to IS NOT NULL) THEN
    INSERT INTO public.task_assignment_reads (task_id, user_id)
    VALUES (NEW.id, NEW.assigned_to)
    ON CONFLICT (task_id, user_id) DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger
CREATE TRIGGER on_task_assignment
  AFTER INSERT OR UPDATE OF assigned_to ON public.workload_tasks
  FOR EACH ROW EXECUTE FUNCTION public.handle_task_assignment();