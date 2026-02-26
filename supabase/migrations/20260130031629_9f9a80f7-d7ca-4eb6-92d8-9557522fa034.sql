-- Create table to track unread task mentions per user
CREATE TABLE public.task_mention_reads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  task_id UUID NOT NULL REFERENCES public.workload_tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create unique index to prevent duplicates
CREATE UNIQUE INDEX task_mention_reads_task_user_idx ON public.task_mention_reads(task_id, user_id);

-- Create index for fast lookups
CREATE INDEX task_mention_reads_user_idx ON public.task_mention_reads(user_id);
CREATE INDEX task_mention_reads_unread_idx ON public.task_mention_reads(user_id) WHERE read_at IS NULL;

-- Enable RLS
ALTER TABLE public.task_mention_reads ENABLE ROW LEVEL SECURITY;

-- Users can only see their own mention reads
CREATE POLICY "Users can view their own mention reads" 
ON public.task_mention_reads 
FOR SELECT 
USING (auth.uid() = user_id);

-- Users can insert their own mention reads (created when someone mentions them)
CREATE POLICY "Users can have mentions created for them" 
ON public.task_mention_reads 
FOR INSERT 
WITH CHECK (true);

-- Users can update their own mention reads (to mark as read)
CREATE POLICY "Users can update their own mention reads" 
ON public.task_mention_reads 
FOR UPDATE 
USING (auth.uid() = user_id);

-- Users can delete their own mention reads
CREATE POLICY "Users can delete their own mention reads" 
ON public.task_mention_reads 
FOR DELETE 
USING (auth.uid() = user_id);