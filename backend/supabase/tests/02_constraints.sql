-- CHECK / UNIQUE / NOT NULL constraints (run as postgres to isolate constraints from RLS).

select tests.throws($$insert into tasks (title) values ('   ')$$, '23514', 'blank task title rejected');
select tests.throws($$insert into tasks (title, status) values ('x', 'done')$$, '23514', 'unknown status rejected');
select tests.throws($$insert into tasks (title, priority) values ('x', 'critical')$$, '23514', 'unknown priority rejected');
select tests.throws($$insert into tasks (title, estimate_minutes) values ('x', 0)$$, '23514', 'zero estimate rejected');
select tests.throws($$insert into tasks (title, starts_at, due_at) values ('x', now(), now() - interval '1 day')$$,
                    '23514', 'start after due rejected');
select tests.throws($$update tasks set completed_at = now() where id = (select id from tasks where status='todo' limit 1)$$,
                    '23514', 'completed_at on an unfinished task rejected');
select tests.throws($$insert into tasks (task_number, title) values (1, 'x')$$, '428C9', 'task_number cannot be set manually');

select tests.throws($$insert into members (full_name, username, job_title) values ('A', 'Bad Name', 'x')$$,
                    '23514', 'username format enforced');
select tests.throws($$insert into members (full_name, username, job_title, email) values ('A', 'okname', 'x', 'not-an-email')$$,
                    '23514', 'email format enforced');
select tests.throws($$insert into members (full_name, username, job_title) values ('A', 'Jessy', 'x')$$,
                    '23514', 'usernames must be lowercase');
select tests.throws($$insert into members (full_name, username, job_title, email) values ('A', 'jessy2', 'x', 'JESSY@ZIDIO.DEV')$$,
                    '23505', 'emails unique case-insensitively');
select tests.throws($$insert into member_follows (follower_id, followee_id) select id, id from members limit 1$$,
                    '23514', 'cannot follow yourself');

select tests.throws($$insert into tags (name, color) values ('New', 'red')$$, '23514', 'tag colour limited to palette');
select tests.throws($$insert into tags (name, color) values ('design system', 'green')$$, '23505', 'tag names unique case-insensitively');
select tests.throws($$insert into task_tags (task_id, tag_id, position)
                      select t.id, (select id from tags where name <> (select name from tags g join task_tags tt on tt.tag_id = g.id where tt.task_id = t.id and tt.position = 0) limit 1), 0
                      from tasks t where t.task_number = 25011$$,
                    '23505', 'only one tag can hold position 0 (kanban label)');
select tests.throws($$insert into task_checklist_items (task_id, position, title) select id, 0, 'dup' from tasks where task_number = 25010$$,
                    '23505', 'checklist positions unique per task');
select tests.throws($$insert into task_assignees (task_id, member_id, is_lead)
                      select 'f0000000-0000-0000-0000-000000000000'::uuid, id, true from members limit 1$$,
                    '23503', 'assignee must reference an existing task');
select tests.throws($$insert into task_assignees (task_id, member_id, is_lead)
                      select t.id, m.id, true from tasks t, members m
                      where t.task_number = 25010 and m.username = 'zara'$$,
                    '23505', 'at most one lead per task');

select tests.throws($$insert into files (name, mime_type, size_bytes, object_name) values ('virus.exe', 'x/y', 10, '00000000-0000-0000-0000-000000000000/virus.exe')$$,
                    '23514', 'unsupported file extension rejected');
select tests.throws($$insert into files (name, mime_type, size_bytes, object_name) values ('big.pdf', 'application/pdf', 10485761, '00000000-0000-0000-0000-000000000000/big.pdf')$$,
                    '23514', 'files over 10 MB rejected');
select tests.throws($$insert into files (name, mime_type, size_bytes, object_name) values ('a.pdf', 'application/pdf', 10, '../etc/passwd')$$,
                    '23514', 'object name format enforced');
select tests.ok((select kind from files where name = 'Presentations.doc' limit 1) = 'docs', 'file kind derived from extension');

select tests.throws($$insert into events (title, starts_at, ends_at) values ('x', now(), now() - interval '1 hour')$$,
                    '23514', 'event cannot end before it starts');
select tests.throws($$insert into events (title, starts_at, ends_at, meeting_url) values ('x', now(), now(), 'http://insecure')$$,
                    '23514', 'meeting links must be https');
select tests.throws($$insert into events (title, starts_at, ends_at, color) values ('x', now(), now(), 'green')$$,
                    '23514', 'event colour limited to calendar palette');

select tests.throws($$insert into messages (conversation_id, sender_id) select conversation_id, member_id from conversation_participants limit 1$$,
                    '23514', 'empty message rejected');
select tests.throws($$insert into conversation_participants (conversation_id, member_id)
                      select c.id, (select id from members where username = 'zara') from conversations c limit 1$$,
                    '23514', 'conversations are limited to two participants');
select tests.throws($$insert into conversations (pair_key) select pair_key from conversations limit 1$$,
                    '23505', 'one conversation per member pair');

select tests.throws($$update workspace_settings set timezone = 'Mars/Olympus'$$, '22023', 'unknown timezone rejected');
select tests.throws($$update workspace_settings set time_format = '36h'$$, '23514', 'time format limited to 12h/24h');
select tests.throws($$insert into workspace_settings (id, owner_member_id) select false, id from members limit 1$$,
                    '23514', 'workspace_settings is a singleton');
select tests.throws($$insert into notifications (recipient_id, type, title) select id, 'spam', 'x' from members limit 1$$,
                    '23514', 'notification type limited');
