-- A.R.T BAZAR business rule: marketplace commission is 10%.
-- Safe to apply only before any orders or seller accounts exist. Existing agreements
-- are never silently changed by this setting update.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.orders) THEN
    RAISE EXCEPTION 'Cannot change marketplace commission after orders exist';
  END IF;

  IF EXISTS (SELECT 1 FROM public.shopnova_sellers) THEN
    RAISE EXCEPTION 'Cannot change marketplace commission after seller accounts exist';
  END IF;

  UPDATE public.store_settings
  SET value = '10'::jsonb
  WHERE key = 'marketplace_commission_percent';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Marketplace commission setting is missing';
  END IF;
END
$$;
