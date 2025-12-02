-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create app_role enum for user roles
CREATE TYPE public.app_role AS ENUM ('company', 'voter');

-- Create profiles table (auto-populated from auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  wallet_address TEXT UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create user_roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, role)
);

-- Create companies table
CREATE TABLE public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL UNIQUE,
  company_name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create elections table
CREATE TABLE public.elections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  contract_address TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ended_at TIMESTAMP WITH TIME ZONE
);

-- Create candidates table
CREATE TABLE public.candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID REFERENCES public.elections(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  email TEXT,
  image_url TEXT,
  vote_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create voters table
CREATE TABLE public.voters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID REFERENCES public.elections(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  wallet_address TEXT,
  has_voted BOOLEAN DEFAULT FALSE,
  voted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(election_id, email)
);

-- Create votes table (stores both on-chain and off-chain data)
CREATE TABLE public.votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID REFERENCES public.elections(id) ON DELETE CASCADE NOT NULL,
  voter_id UUID REFERENCES public.voters(id) ON DELETE CASCADE NOT NULL,
  candidate_id UUID REFERENCES public.candidates(id) ON DELETE CASCADE NOT NULL,
  wallet_address TEXT NOT NULL,
  transaction_hash TEXT,
  verified_on_chain BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(election_id, voter_id)
);

-- Create blockchain_transactions table (for tracking all blockchain interactions)
CREATE TABLE public.blockchain_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_hash TEXT NOT NULL UNIQUE,
  transaction_type TEXT NOT NULL,
  from_address TEXT NOT NULL,
  to_address TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'failed')),
  block_number BIGINT,
  gas_used TEXT,
  related_election_id UUID REFERENCES public.elections(id) ON DELETE SET NULL,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  confirmed_at TIMESTAMP WITH TIME ZONE
);

-- Enable Row Level Security on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.elections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blockchain_transactions ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check user roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Create function to handle new user registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  );
  RETURN NEW;
END;
$$;

-- Create trigger for new user registration
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Create triggers for updated_at
CREATE TRIGGER handle_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER handle_companies_updated_at
  BEFORE UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- RLS Policies for user_roles
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "System can insert roles"
  ON public.user_roles FOR INSERT
  WITH CHECK (true);

-- RLS Policies for companies
CREATE POLICY "Companies can view their own data"
  ON public.companies FOR SELECT
  USING (public.has_role(auth.uid(), 'company') AND auth.uid() = user_id);

CREATE POLICY "Companies can insert their own data"
  ON public.companies FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'company') AND auth.uid() = user_id);

CREATE POLICY "Companies can update their own data"
  ON public.companies FOR UPDATE
  USING (public.has_role(auth.uid(), 'company') AND auth.uid() = user_id);

-- RLS Policies for elections
CREATE POLICY "Companies can view their own elections"
  ON public.elections FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.companies
      WHERE companies.id = elections.company_id
      AND companies.user_id = auth.uid()
    )
  );

CREATE POLICY "Companies can create elections"
  ON public.elections FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.companies
      WHERE companies.id = company_id
      AND companies.user_id = auth.uid()
    )
  );

CREATE POLICY "Companies can update their elections"
  ON public.elections FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.companies
      WHERE companies.id = elections.company_id
      AND companies.user_id = auth.uid()
    )
  );

CREATE POLICY "Voters can view elections they're registered for"
  ON public.elections FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.voters
      WHERE voters.election_id = elections.id
      AND voters.user_id = auth.uid()
    )
  );

-- RLS Policies for candidates
CREATE POLICY "Companies can manage candidates in their elections"
  ON public.candidates FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.elections e
      JOIN public.companies c ON c.id = e.company_id
      WHERE e.id = candidates.election_id
      AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "Voters can view candidates in their elections"
  ON public.candidates FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.voters v
      WHERE v.election_id = candidates.election_id
      AND v.user_id = auth.uid()
    )
  );

-- RLS Policies for voters
CREATE POLICY "Companies can manage voters in their elections"
  ON public.voters FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.elections e
      JOIN public.companies c ON c.id = e.company_id
      WHERE e.id = voters.election_id
      AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "Voters can view their own voter records"
  ON public.voters FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Voters can update their own voter records"
  ON public.voters FOR UPDATE
  USING (auth.uid() = user_id);

-- RLS Policies for votes
CREATE POLICY "Companies can view votes in their elections"
  ON public.votes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.elections e
      JOIN public.companies c ON c.id = e.company_id
      WHERE e.id = votes.election_id
      AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "Voters can insert their own votes"
  ON public.votes FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.voters v
      WHERE v.id = voter_id
      AND v.user_id = auth.uid()
      AND v.has_voted = FALSE
    )
  );

CREATE POLICY "Voters can view their own votes"
  ON public.votes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.voters v
      WHERE v.id = votes.voter_id
      AND v.user_id = auth.uid()
    )
  );

-- RLS Policies for blockchain_transactions
CREATE POLICY "Companies can view transactions for their elections"
  ON public.blockchain_transactions FOR SELECT
  USING (
    related_election_id IS NULL OR
    EXISTS (
      SELECT 1 FROM public.elections e
      JOIN public.companies c ON c.id = e.company_id
      WHERE e.id = related_election_id
      AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "Authenticated users can insert blockchain transactions"
  ON public.blockchain_transactions FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Enable realtime for votes (for real-time vote tracking)
ALTER PUBLICATION supabase_realtime ADD TABLE public.votes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.candidates;