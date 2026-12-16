-- RPC behaviour and derived values in views.

-- create_task (each call in its own statement: changes made by a volatile
-- function are not visible to the statement that called it)
select set_config('t.a', create_task('By username', '@Mark')::text, true);
select tests.ok((select assignee_ids[1] = (select id from members where username = 'mark')
                 from task_overview where id = current_setting('t.a')::uuid),
                'create_task resolves usernames case-insensitively (with optional @)');
select set_config('t.b', create_task('By email', 'JESSY@zidio.dev')::text, true);
select tests.ok((select (assignees->0->>'is_lead')::boolean and assignees->0->>'full_name' = 'Jessy'
                 from task_overview where id = current_setting('t.b')::uuid),
                'create_task resolves emails and marks the lead');
select tests.throws($$select create_task('Nobody', 'ghost@nowhere.dev')$$, 'P0002', 'unknown assignee rejected');
select tests.throws($$select create_task('Late', null, null, now() - interval '2 days')$$, '22023', 'past due date rejected');
select tests.throws($$select create_task('  ')$$, '22023', 'blank title rejected');
select set_config('t.c', create_task('Full', null, null, null, 'desc', 'todo', 'high', 90,
                                      array[(select id from tags where name = 'Typography')],
                                      array['one', 'two', '   '])::text, true);
select tests.ok((select checklist_total = 2 and tags->0->>'name' = 'Typography'
                 from task_overview where id = current_setting('t.c')::uuid),
                'create_task stores tags and non-blank checklist items atomically');
select tests.ok((select task_number from tasks where title = 'Full') > 25078, 'task numbers keep increasing');

-- move_task
select move_task((select id from tasks where title = 'TaskBridge'), 'in_progress', 5);
select tests.ok((select status from tasks where title = 'TaskBridge') = 'on_hold',
                'moving within In progress keeps on_hold');
select move_task((select id from tasks where title = 'TaskBridge'), 'done', 1);
select tests.ok((select status = 'completed' and completed_at is not null from tasks where title = 'TaskBridge'),
                'moving to Done completes the task');
select move_task((select id from tasks where title = 'TaskBridge'), 'in_progress', 2);
select tests.ok((select status from tasks where title = 'TaskBridge') = 'in_progress',
                'moving from Done to In progress sets in_progress');
select tests.throws($$select move_task((select id from tasks limit 1), 'archive', 1)$$, '22023', 'unknown column rejected');
select tests.throws($$select move_task(gen_random_uuid(), 'todo', 1)$$, 'P0002', 'unknown task rejected');

-- reorder_checklist
select reorder_checklist(t.id, (select array_agg(id order by position desc) from task_checklist_items where task_id = t.id))
from tasks t where t.task_number = 25010;
select tests.ok((select i.title from task_checklist_items i join tasks t on t.id = i.task_id
                 where t.task_number = 25010 and i.position = 0) = 'Preparing the developer handoff',
                'reorder_checklist reverses order without unique collisions');
select tests.throws($$select reorder_checklist((select id from tasks where task_number = 25010), array[gen_random_uuid()])$$,
                    '22023', 'reorder rejects foreign or missing ids');

-- dashboard_stats derives from records
select tests.throws($$select dashboard_stats(current_date, current_date - 1)$$, '22023', 'inverted range rejected');
create temp table s1 as select dashboard_stats(current_date - 6, current_date) as s;
update tasks set status = 'completed' where task_number = 25013;
select tests.ok((select (dashboard_stats(current_date - 6, current_date)->>'completed')::int
                 = (s->>'completed')::int + 1 from s1),
                'completed count reflects a newly completed task');
select tests.ok((select sum((d->>'completed')::int) from s1, jsonb_array_elements(s->'daily') d)
                 = (select count(*) from tasks where completed_at >= (current_date - 6)::timestamp at time zone 'Asia/Kolkata'
                    and status = 'completed') - 1,
                'activity series sums to tasks completed in the window');

-- views
select tests.ok((select progress_pct from task_overview where task_number = 25011) = 62, 'progress derives from checklist (8/13 → 62 %)');
select tests.ok((select display_status from task_overview where title = 'MilestoneMate') = 'overdue',
                'past-due unfinished task displays as overdue');
select tests.ok((select board_column from task_overview where title = 'VisionTrack') = 'in_progress',
                'in_transit tasks sit in the In progress column');
select tests.ok((select task_count from member_overview where username = 'meera') =
                (select count(*) from task_assignees ta join members m on m.id = ta.member_id where m.username = 'meera'),
                'member task_count derives from assignments');
select tests.ok((select is_followed from member_overview where username = 'mark'), 'is_followed reflects the owner''s follows');
select tests.ok((select unread_count > 0 from conversation_overview where counterpart_name = 'Elara Sinclair'),
                'incoming unread messages are counted');
select tests.ok((select last_message_read from conversation_overview where counterpart_name = 'Adrian Fox'),
                'my last message shows as read when the other side has read it');

-- frozen clock (visual QA)
insert into app.clock_override (frozen_at) values ('2030-01-01T00:00:00Z');
select tests.ok(app.now() = '2030-01-01T00:00:00Z'::timestamptz, 'app.now() honours the clock override');
select tests.ok((select display_status from task_overview where title = 'ProjectPulse') = 'overdue',
                'derived overdue state follows app.now()');

-- start_conversation (anon)
delete from app.clock_override;
set local role anon;
select set_config('t.conv1', start_conversation((select id from members where username = 'saran'))::text, true);
select set_config('t.conv2', start_conversation((select id from members where username = 'saran'))::text, true);
select tests.ok(current_setting('t.conv1') = current_setting('t.conv2'), 'start_conversation is idempotent');
select tests.ok((select count(*) from conversation_participants where conversation_id = current_setting('t.conv1')::uuid) = 2,
                'new conversation has the owner and the member as participants');
select tests.lives($$insert into messages (conversation_id, body) values (current_setting('t.conv1')::uuid, 'Hi Saran')$$,
                   'owner can message in the new conversation');
select tests.throws($$select start_conversation((select id from members where username = 'amanda'))$$, '22023',
                    'cannot start a conversation with yourself');
select tests.throws($$select start_conversation(gen_random_uuid())$$, 'P0002', 'unknown member is rejected');
select tests.throws($$insert into conversations (pair_key) values ('x:y')$$, '42501', 'anon still cannot insert conversations directly');
reset role;
