CREATE TABLE public.grave_flowers (
  mint text PRIMARY KEY,
  flower_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.grave_flowers TO anon, authenticated;
GRANT ALL ON public.grave_flowers TO service_role;
ALTER TABLE public.grave_flowers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read flower counts" ON public.grave_flowers FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.leave_flower(p_mint text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count integer;
BEGIN
  IF p_mint IS NULL OR p_mint !~ '^[1-9A-HJ-NP-Za-km-z]{24,48}$' THEN
    RAISE EXCEPTION 'invalid mint';
  END IF;
  INSERT INTO public.grave_flowers (mint, flower_count)
  VALUES (p_mint, 1)
  ON CONFLICT (mint) DO UPDATE
    SET flower_count = public.grave_flowers.flower_count + 1, updated_at = now()
  RETURNING flower_count INTO new_count;
  RETURN new_count;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.leave_flower(text) FROM public;
GRANT EXECUTE ON FUNCTION public.leave_flower(text) TO anon, authenticated, service_role;