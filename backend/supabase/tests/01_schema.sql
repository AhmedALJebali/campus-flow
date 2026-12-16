-- Schema integrity: RLS everywhere, revoked defaults, FK rules, view and function hardening.

select tests.ok(
  not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
              where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  'every public table has RLS enabled');

select tests.ok(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r') = 17,
  'exactly the 17 designed tables exist');

-- Supabase default privileges were revoked: anon has no table-wide INSERT/UPDATE anywhere.
select tests.ok(
  not exists (select 1 from information_schema.role_table_grants
              where grantee = 'anon' and table_schema = 'public'
                and privilege_type in ('INSERT', 'UPDATE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
  'anon holds no table-wide INSERT/UPDATE/TRUNCATE grants (column grants only)');

select tests.ok(
  not exists (select 1 from information_schema.role_table_grants
              where grantee = 'anon' and table_schema = 'public' and privilege_type = 'DELETE'
                and table_name in ('members', 'tags', 'disciplines', 'files', 'conversations',
                                   'conversation_participants', 'messages', 'notifications',
                                   'workspace_settings')),
  'anon cannot delete from protected tables');

select tests.ok(
  (select array_agg(c.relname::text order by c.relname) from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v'
      and coalesce(c.reloptions, '{}') @> array['security_invoker=true'])
  = array['conversation_overview', 'member_overview', 'task_overview'],
  'all views are security_invoker');

select tests.ok(
  not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname in ('public', 'app') and p.prosecdef
                and not coalesce(p.proconfig, '{}') @> array['search_path=""']),
  'every SECURITY DEFINER function pins search_path to empty');

select tests.ok(
  not has_table_privilege('anon', 'app.clock_override', 'select'),
  'anon cannot read the clock override table');

-- Foreign-key deletion rules exactly as documented.
with expected(tbl, col, rule) as (values
  ('members', 'discipline_id', 'SET NULL'),
  ('workspace_settings', 'owner_member_id', 'RESTRICT'),
  ('member_follows', 'follower_id', 'CASCADE'),
  ('member_follows', 'followee_id', 'CASCADE'),
  ('tasks', 'created_by', 'SET NULL'),
  ('task_assignees', 'task_id', 'CASCADE'),
  ('task_assignees', 'member_id', 'CASCADE'),
  ('task_tags', 'task_id', 'CASCADE'),
  ('task_tags', 'tag_id', 'RESTRICT'),
  ('task_checklist_items', 'task_id', 'CASCADE'),
  ('files', 'task_id', 'SET NULL'),
  ('files', 'uploaded_by', 'SET NULL'),
  ('events', 'organizer_id', 'SET NULL'),
  ('event_attendees', 'event_id', 'CASCADE'),
  ('event_attendees', 'member_id', 'CASCADE'),
  ('conversation_participants', 'conversation_id', 'CASCADE'),
  ('conversation_participants', 'member_id', 'CASCADE'),
  ('messages', 'conversation_id', 'CASCADE'),
  ('messages', 'sender_id', 'SET NULL'),
  ('notifications', 'recipient_id', 'CASCADE'),
  ('tasks', 'course_id', 'SET NULL')
), actual as (
  select kcu.table_name::text as tbl, kcu.column_name::text as col, rc.delete_rule::text as rule
  from information_schema.referential_constraints rc
  join information_schema.key_column_usage kcu
    on kcu.constraint_name = rc.constraint_name and kcu.constraint_schema = rc.constraint_schema
  where rc.constraint_schema = 'public'
)
select tests.ok(
  (select count(*) from expected) = 21
  and not exists (select * from expected except select * from actual)
  and not exists (select * from actual except select * from expected),
  'all 21 foreign keys exist with the documented ON DELETE rules');

select tests.ok(
  (select count(*) from pg_publication_tables where pubname = 'supabase_realtime'
     and tablename in ('messages', 'notifications')) = 2,
  'messages and notifications are published for realtime');

select tests.ok(
  exists (select 1 from storage.buckets where id = 'task-files' and not public and file_size_limit = 10485760)
  and exists (select 1 from storage.buckets where id = 'message-attachments' and not public),
  'storage buckets are private and size-limited');
