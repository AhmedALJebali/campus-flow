-- Trigger behaviour and ON DELETE behaviour.

-- completed_at / started_at lifecycle
update tasks set status = 'in_progress' where task_number = 25013;
select tests.ok((select started_at is not null and completed_at is null from tasks where task_number = 25013),
                'moving out of todo sets started_at');
update tasks set status = 'completed' where task_number = 25013;
select tests.ok((select completed_at is not null from tasks where task_number = 25013), 'completing sets completed_at');
update tasks set status = 'todo' where task_number = 25013;
select tests.ok((select completed_at is null from tasks where task_number = 25013), 'reopening clears completed_at');

-- updated_at
update tasks set updated_at = now() - interval '1 day' where task_number = 25014;
update tasks set title = 'Renamed' where task_number = 25014;
select tests.ok((select updated_at > now() - interval '1 minute' from tasks where task_number = 25014),
                'updated_at refreshed on update');

-- notifications honour preferences
delete from notifications;
update workspace_settings set notify_task_update = false;
delete from notifications;
update tasks set status = 'on_hold' where task_number = 25010;
select tests.ok((select count(*) from notifications where type = 'task_update') = 0,
                'no task_update notification while the preference is off');
update workspace_settings set notify_task_update = true;
update tasks set status = 'in_progress' where task_number = 25010;
select tests.ok((select count(*) from notifications where type = 'task_update') = 1,
                'task_update notification when the owner''s task changes status');
select tests.ok((select count(*) from notifications where type = 'settings') >= 1,
                'saving settings produces a settings notification');

-- incoming message notification + last_message_at
update workspace_settings set notify_message = true;
insert into messages (conversation_id, sender_id, body)
select c.id, m.id, 'ping' from conversations c join members m on m.username = 'adrian.fox'
where c.pair_key like '%' || m.id::text || '%';
select tests.ok((select count(*) from notifications where type = 'message') = 1, 'incoming message notifies the owner');
select tests.ok((select last_message_at > now() - interval '1 minute' from conversations c
                 join members m on m.username = 'adrian.fox' where c.pair_key like '%' || m.id::text || '%'),
                'last_message_at follows the newest message');
select tests.throws($$insert into messages (conversation_id, sender_id, body)
                      select c.id, (select id from members where username = 'zara'), 'intruder'
                      from conversations c limit 1$$, '23514', 'non-participants cannot send');

-- deadline sweep is idempotent
update tasks set due_at = now() + interval '3 hours', status = 'in_progress' where task_number = 25011;
insert into task_assignees (task_id, member_id) select id, app.owner_id() from tasks where task_number = 25011
  on conflict do nothing;
delete from notifications where type = 'task_deadline';
select public.refresh_deadline_notifications();
select public.refresh_deadline_notifications();
select tests.ok((select count(*) from notifications where type = 'task_deadline'
                 and body like '%Creating Mobile App Design%') = 1,
                'deadline notifications are de-duplicated per task per day');

-- ON DELETE behaviour
create temp table t_victim as select id from tasks where task_number = 25010;
delete from tasks where id = (select id from t_victim);
select tests.ok(not exists (select 1 from task_assignees where task_id = (select id from t_victim))
            and not exists (select 1 from task_checklist_items where task_id = (select id from t_victim))
            and not exists (select 1 from task_tags where task_id = (select id from t_victim)),
                'deleting a task cascades to assignees, checklist and tag links');
select tests.ok((select count(*) from files where name in ('User Personas.csv', 'User Persona 1.pdf', 'User Personas3.ppt')
                 and task_id is null) = 3,
                'deleting a task keeps its files in the library (task_id set null)');

select tests.throws($$delete from members where id = app.owner_id()$$, '23503', 'the workspace owner cannot be deleted');
select tests.throws($$delete from tags where name = 'Design System'$$, '23503', 'a tag in use cannot be deleted');

create temp table m_victim as select id from members where username = 'evelyn.archer';
delete from members where id = (select id from m_victim);
select tests.ok(exists (select 1 from messages where sender_id is null), 'deleted member''s messages remain with null sender');
select tests.ok(not exists (select 1 from conversation_participants where member_id = (select id from m_victim)),
                'deleted member''s participation removed');
select tests.ok((select organizer_id is null from events where title = 'DesignUp Summit'), 'deleted organiser leaves event intact');

delete from disciplines where slug = 'mobile';
select tests.ok((select discipline_id is null from members where username = 'tessa'), 'deleting a discipline nulls members');
