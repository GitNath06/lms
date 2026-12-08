INSERT INTO public.institution_settings AS current_settings (key, value, updated_at)
VALUES (
  'calendar_settings',
  '{"startDay":"sun","sundayWeekend":false,"saturdayWeekend":true}'::jsonb,
  now()
)
ON CONFLICT (key) DO UPDATE
SET value = CASE
  WHEN jsonb_typeof(current_settings.value) = 'object'
    THEN current_settings.value || '{"saturdayWeekend":true}'::jsonb
  ELSE '{"startDay":"sun","sundayWeekend":false,"saturdayWeekend":true}'::jsonb
END,
updated_at = now();
