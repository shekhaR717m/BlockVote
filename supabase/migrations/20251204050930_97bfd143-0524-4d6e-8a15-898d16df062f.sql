-- Add scheduling fields to elections table
ALTER TABLE public.elections
ADD COLUMN IF NOT EXISTS start_time timestamp with time zone,
ADD COLUMN IF NOT EXISTS end_time timestamp with time zone;

-- Create voter_registrations table for self-registration
CREATE TABLE IF NOT EXISTS public.voter_registrations (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email text NOT NULL,
  full_name text,
  wallet_address text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected'))
);

-- Enable RLS
ALTER TABLE public.voter_registrations ENABLE ROW LEVEL SECURITY;

-- Anyone can register
CREATE POLICY "Anyone can register to vote"
ON public.voter_registrations
FOR INSERT
WITH CHECK (true);

-- Companies can view all registrations
CREATE POLICY "Companies can view registrations"
ON public.voter_registrations
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'company'
  )
);

-- Companies can update registrations (approve/reject)
CREATE POLICY "Companies can manage registrations"
ON public.voter_registrations
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'company'
  )
);

-- Companies can delete registrations
CREATE POLICY "Companies can delete registrations"
ON public.voter_registrations
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'company'
  )
);