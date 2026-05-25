insert into default_preferences (notification_type, channel, enabled)
values
  ('transactional_email', 'email', true),
  ('marketing_email', 'email', false),
  ('marketing_sms', 'sms', true),
  ('marketing_push', 'push', true),
  ('transactional_push', 'push', true)
on conflict (notification_type, channel)
do update set enabled = excluded.enabled, updated_at = now();

insert into global_policies (id, notification_type, channel, region, action, reason, active)
values
  ('marketing_sms_eu_block', 'marketing_sms', 'sms', 'EU', 'deny', 'blocked_by_global_policy', true)
on conflict (id)
do update set
  notification_type = excluded.notification_type,
  channel = excluded.channel,
  region = excluded.region,
  action = excluded.action,
  reason = excluded.reason,
  active = excluded.active,
  updated_at = now();
