-- RLS and grants as the public `anon` role: allowed operations succeed,
-- forbidden ones fail or affect zero rows.

-- Fixtures created as postgres before switching role.
insert into notifications (recipient_id, type, title)
select id, 'message', 'not for the owner' from members where username = 'jessy';
insert into storage.objects (bucket_id, name) values
  ('task-files', '11111111-1111-1111-1111-111111111111/brief.pdf');
-- A conversation that does not include the owner.
insert into conversations (pair_key) values ('jessy:mark');
insert into conversation_participants (conversation_id, member_id)
select c.id, m.id from conversations c, members m where c.pair_key = 'jessy:mark' and m.username in ('jessy', 'mark');
insert into messages (conversation_id, sender_id, body)
select c.id, m.id, 'private' from conversations c, members m where c.pair_key = 'jessy:mark' and m.username = 'jessy';

select set_config('test.foreign_conv', (select id::text from conversations where pair_key = 'jessy:mark'), true);

set local role anon;

-- Reads
select tests.ok((select count(*) from task_overview) = 78, 'anon reads tasks through task_overview');
select tests.ok((select count(*) from member_overview) = 27, 'anon reads the people directory');
select tests.ok((select (dashboard_stats(current_date - 6, current_date)->>'total')::int) = 78, 'anon can call dashboard_stats');
select tests.ok(not exists (select 1 from notifications where title = 'not for the owner'),
                'anon cannot see notifications addressed to others');
select tests.ok(not exists (select 1 from messages where body = 'private'),
                'anon cannot read conversations the owner is not part of');
select tests.ok(not exists (select 1 from conversation_overview where counterpart_name = 'Mark'
                            and last_message_body = 'private'), 'conversation_overview respects RLS');
select tests.throws($$select * from app.clock_override$$, '42501', 'anon cannot read app internals');

-- Tasks: full CRUD on editable columns only
select tests.lives($$select create_task('RLS task', 'jessy@zidio.dev', null, now() + interval '2 days')$$,
                   'anon creates a task through create_task');
select tests.ok((select created_by = app.owner_id() from tasks where title = 'RLS task'), 'created_by forced to the owner');
select tests.lives($$update tasks set title = 'RLS task 2', priority = 'high' where title = 'RLS task'$$, 'anon edits a task');
select tests.throws($$update tasks set completed_at = now() where title = 'RLS task 2'$$, '42501', 'anon cannot write completed_at');
select tests.throws($$update tasks set created_by = null where title = 'RLS task 2'$$, '42501', 'anon cannot rewrite created_by');
select tests.throws($$insert into tasks (title, completed_at) values ('x', now())$$, '42501', 'anon cannot insert trigger-owned columns');
select tests.lives($$update task_checklist_items set is_done = not is_done
                     where task_id = (select id from tasks where task_number = 25010) and position = 0$$,
                   'anon toggles a checklist item');
select tests.ok(tests.affected($$delete from tasks where title = 'RLS task 2'$$) = 1, 'anon deletes a task');

-- Members: only the owner's own profile, only profile columns
select tests.ok(tests.affected($$update members set job_title = 'Head of Product' where id = app.owner_id()$$) = 1,
                'anon edits the owner profile');
select tests.ok(tests.affected($$update members set job_title = 'Hacked' where username = 'jessy'$$) = 0,
                'anon cannot edit another member');
select tests.throws($$update members set username = 'boss' where id = app.owner_id()$$, '42501', 'anon cannot change usernames');
select tests.throws($$insert into members (full_name, username, job_title) values ('X', 'xx_x', 'x')$$, '42501', 'anon cannot add members');
select tests.throws($$delete from members where username = 'jessy'$$, '42501', 'anon cannot delete members');

-- Follows: always as the owner
select tests.lives($$insert into member_follows (followee_id) select id from members where username = 'jessy'$$, 'anon follows a member');
select tests.ok(exists (select 1 from member_follows f join members m on m.id = f.followee_id
                        where m.username = 'jessy' and f.follower_id = app.owner_id()), 'follow recorded for the owner');
select tests.throws($$insert into member_follows (follower_id, followee_id)
                      select a.id, b.id from members a, members b where a.username = 'mark' and b.username = 'zara'$$,
                    '42501', 'anon cannot follow on someone else''s behalf');
select tests.ok(tests.affected($$delete from member_follows where follower_id <> app.owner_id()$$) = 0,
                'anon cannot remove other people''s follows');

-- Settings: preferences yes, identity no
select tests.lives($$update workspace_settings set time_format = '12h', notify_mentor_help = true$$, 'anon saves settings');
select tests.throws($$update workspace_settings set owner_member_id = (select id from members where username = 'jessy')$$,
                    '42501', 'anon cannot change who the owner is');

-- Notifications: read-only except read_at, own only
select tests.throws($$insert into notifications (recipient_id, type, title) values (app.owner_id(), 'settings', 'fake')$$,
                    '42501', 'anon cannot create notifications');
select tests.ok(tests.affected($$update notifications set read_at = now() where recipient_id = app.owner_id()$$) > 0,
                'anon marks own notifications read');
select tests.throws($$update notifications set title = 'x'$$, '42501', 'anon cannot rewrite notification content');
select tests.throws($$delete from notifications$$, '42501', 'anon cannot delete notifications');

-- Messages
select tests.lives($$insert into messages (conversation_id, body)
                     select id, 'hello from anon' from conversation_overview where counterpart_name = 'Adrian Fox'$$,
                   'anon sends a message in an owner conversation');
select tests.ok((select sender_id = app.owner_id() from messages where body = 'hello from anon'),
                'sender forced to the owner');
select tests.throws($$insert into messages (conversation_id, sender_id, body)
                      select id, counterpart_id, 'spoof' from conversation_overview limit 1$$,
                    '42501', 'anon cannot spoof the sender');
select tests.throws($$insert into messages (conversation_id, body) values (current_setting('test.foreign_conv')::uuid, 'x')$$,
                    null, 'anon cannot post into a conversation without the owner (trigger or RLS rejects)');
select tests.throws($$update messages set body = 'edited'$$, '42501', 'messages are immutable for anon');
select tests.throws($$update conversation_participants set last_read_at = now() - interval '1 year'$$,
                    '42501', 'read markers only move through mark_conversation_read');
select tests.lives($$select mark_conversation_read(id) from conversation_overview where counterpart_name = 'Adrian Fox'$$,
                   'anon marks a conversation read');

-- Files and storage
select tests.lives($$insert into storage.objects (bucket_id, name)
                     values ('task-files', '22222222-2222-2222-2222-222222222222/spec.pdf')$$,
                   'anon uploads to task-files');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('avatars', '22222222-2222-2222-2222-222222222222/x.png')$$,
                    '42501', 'anon cannot upload to other buckets');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('task-files', 'no-folder.pdf')$$,
                    '42501', 'object names must be namespaced by a uuid folder');
select tests.lives($$insert into files (name, mime_type, size_bytes, object_name)
                     values ('spec.pdf', 'application/pdf', 1200, '22222222-2222-2222-2222-222222222222/spec.pdf')$$,
                   'anon records an uploaded file');
select tests.ok((select uploaded_by = app.owner_id() from files where object_name like '22222222%'), 'uploader forced to the owner');
select tests.throws($$insert into files (name, mime_type, size_bytes, object_name)
                      values ('ghost.pdf', 'application/pdf', 1200, '33333333-3333-3333-3333-333333333333/ghost.pdf')$$,
                    '23503', 'file rows must point at an uploaded object');
select tests.throws($$delete from files$$, '42501', 'anon cannot delete files');
select tests.ok(tests.affected($$delete from storage.objects$$) = 0, 'anon cannot delete storage objects');

-- Events
select tests.lives($$insert into events (title, starts_at, ends_at, color) values ('Anon event', now(), now() + interval '1 hour', 'pink')$$,
                   'anon adds an event');
select tests.lives($$update events set title = 'Anon event 2' where title = 'Anon event'$$, 'anon edits an event');
select tests.ok(tests.affected($$delete from events where title = 'Anon event 2'$$) = 1, 'anon deletes an event');

-- Lookups are read-only
select tests.throws($$insert into tags (name, color) values ('x', 'green')$$, '42501', 'anon cannot add tags');
select tests.throws($$delete from disciplines$$, '42501', 'anon cannot delete disciplines');

reset role;
