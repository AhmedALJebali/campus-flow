-- Seed data mirroring the Figma content. Dates are relative to the seeding
-- moment, so "today", "this week" and "upcoming" always have data.
-- Runs as a privileged role (postgres / service_role), after the migrations.
-- Image paths point at static assets shipped in /public/images.

begin;

create function pg_temp.mid(p_username text) returns uuid language sql stable as
  $$ select id from public.members where username = p_username $$;
create function pg_temp.tid(p_title text) returns uuid language sql stable as
  $$ select id from public.tasks where title = p_title $$;
create function pg_temp.tagid(p_name text) returns uuid language sql stable as
  $$ select id from public.tags where name = p_name $$;

-- Anchor: the current hour, so seeds and queries agree on "today".
create temp table seed_anchor as select date_trunc('hour', now()) as t0, date_trunc('day', now()) as d0;

-- ---------------------------------------------------------------- disciplines
insert into public.disciplines (name, slug) values
  ('Design', 'design'), ('Development', 'development'), ('Mobile', 'mobile'), ('Management', 'management');

-- -------------------------------------------------------------------- members
insert into public.members (member_number, full_name, username, email, job_title, discipline_id, bio, avatar_url)
overriding system value
select n, full_name, username, username || '@zidio.dev', job_title,
       (select id from public.disciplines where slug = disc), bio, '/images/avatars/' || username || '.jpg'
from (values
  ( 1, 'Amanda Collins',    'amanda',         'Project Manager',          'management',  'Leading the ZIDIO product team.'),
  ( 2, 'Jessy',             'jessy',          'Web Developer',            'development', 'Hi, I''m Jessica Jane. I am a doctoral student at Harvard University majoring in Web development and accessibility.'),
  ( 3, 'Mark',              'mark',           '3D Design',                'design',      'Hi, I''m Mark Ellison. I build product renders and motion pieces for launch campaigns.'),
  ( 4, 'Carolyn',           'carolyn',        'UI UX Design',             'design',      'Hi, I''m Carolyn Reyes. I design onboarding flows and run usability studies.'),
  ( 5, 'Alex Stanton',      'alex.stanton',   'UI / UX Designer',         'design',      'Hi, I''m Alex Stanton. I am a doctoral student at Oxford University majoring in UI / UX research and interaction design.'),
  ( 6, 'Tessa',             'tessa',          'Android Developer',        'mobile',      'Hi, I''m Antoine Griezmann. I''m an Android Developer at Google company working on large-screen experiences.'),
  ( 7, 'Anna White',        'anna.white',     '3D Design',                'design',      'Hi, I''m Anna White. I''m a professional 3D Designer at Blender company focused on product visualisation.'),
  ( 8, 'Daniel',            'daniel',         '2D Design',                'design',      'Hi, I''m Richard Kyle. I''m a professional 2D Designer at Photoshop company creating illustration systems.'),
  ( 9, 'Alice',             'alice',          'IOS Developer',            'mobile',      'Hi, I''m Julia Philips. I''m a senior manager at Apple company leading iOS platform work.'),
  (10, 'Dennis Nzioki',     'dennis.nzioki',  'Asct. Product Designer',   'design',      'Associate product designer working on mobile app design systems.'),
  (11, 'Meera',             'meera',          'Frontend Developer',       'development', 'Frontend developer who loves design systems.'),
  (12, 'Amrin',             'amrin',          'Backend Developer',        'development', 'Backend developer focused on APIs and data.'),
  (13, 'Sam',               'sam',            'QA Engineer',              'development', 'Keeps releases boring, in the best way.'),
  (14, 'David',             'david',          'Product Designer',         'design',      'Product designer for workflow tools.'),
  (15, 'Saran',             'saran',          'Data Analyst',             'management',  'Turns dashboards into decisions.'),
  (16, 'Zara',              'zara',           'Scrum Master',             'management',  'Facilitates sprints and retros.'),
  (17, 'Mahi',              'mahi',           'DevOps Engineer',          'development', 'Automates everything that runs twice.'),
  (18, 'Alex Pearson',      'alex.pearson',   'UX Researcher',            'design',      'Runs user persona workshops.'),
  (19, 'Matthews Perry',    'matthews.perry', 'Visual Designer',          'design',      'Owns colour, type and the UI palette.'),
  (20, 'Evelyn Archer',     'evelyn.archer',  'Design Mentor',            'design',      'Mentors junior designers on responsive layouts.'),
  (21, 'Adrian Fox',        'adrian.fox',     'Frontend Developer',       'development', 'Builds accessible React components.'),
  (22, 'Nathaniel Sterling','nathaniel.sterling','Product Owner',         'management',  'Keeps the roadmap honest.'),
  (23, 'Jeremy Zucker',     'jeremy.zucker',  'Motion Designer',          'design',      'Animates interfaces and brand moments.'),
  (24, 'Elara Sinclair',    'elara.sinclair', 'Content Designer',         'design',      'Writes the words inside the product.'),
  (25, 'Jason Stanley',     'jason.stanley',  'Fullstack Developer',      'development', 'Ships features end to end.'),
  (26, 'Isla Bennett',      'isla.bennett',   'Mobile Developer',         'mobile',      'Cross-platform mobile engineer.'),
  (27, 'Matteo Laurent',    'matteo.laurent', 'Illustrator',              'design',      'Draws the empty states nobody notices.')
) as v(n, full_name, username, job_title, disc, bio);

select setval(pg_get_serial_sequence('public.members', 'member_number'),
              (select max(member_number) from public.members));

update public.members set last_seen_at = now() where username in ('evelyn.archer', 'jessy', 'mark');

insert into public.workspace_settings (owner_member_id, language, timezone, time_format)
values (pg_temp.mid('amanda'), 'en', 'Asia/Kolkata', '24h');

insert into public.member_follows (follower_id, followee_id, created_at)
select pg_temp.mid('amanda'), pg_temp.mid(u), now() - (ord || ' hours')::interval
from unnest(array['mark', 'alex.stanton', 'anna.white', 'evelyn.archer']) with ordinality as x(u, ord);
-- Some popularity spread for "Sort By: Popular".
insert into public.member_follows (follower_id, followee_id)
select pg_temp.mid(a), pg_temp.mid(b) from (values
  ('jessy','alex.stanton'), ('mark','alex.stanton'), ('carolyn','alex.stanton'), ('tessa','alex.stanton'),
  ('mark','jessy'), ('carolyn','jessy'), ('alice','jessy'),
  ('jessy','tessa'), ('daniel','tessa'),
  ('jessy','anna.white'), ('alice','daniel'), ('tessa','alice'), ('anna.white','carolyn')
) as f(a, b);

-- ----------------------------------------------------------------------- tags
insert into public.tags (name, color) values
  ('Design System', 'green'), ('Development', 'pink'), ('Typography', 'blue'),
  ('UI UX Design', 'purple'), ('Apps Design', 'orange'), ('Web Developer', 'yellow');

-- ---------------------------------------------------------------------- tasks
-- My Tasks table rows from the design come first, so they get IDs 25001-25009 as designed.
insert into public.tasks (title, status, priority, estimate_minutes, starts_at, due_at, board_position,
                          created_by, completed_at)
select title, status, priority, est, a.t0 + (d - 168 || ' hours')::interval, a.t0 + (d || ' hours')::interval,
       pos, pg_temp.mid('amanda'),
       case when status = 'completed' then a.t0 - (abs(d) + 2 || ' hours')::interval end
from seed_anchor a, (values
  ('ProjectPath',   'completed',  'medium', 10080, -40,  10),
  ('TaskSprint',    'in_progress','high',     540,  30,  11),
  ('MilestoneMate', 'in_progress','urgent', 20160, -26,  12),  -- overdue
  ('PlanTrack',     'completed',  'low',     4320, -60,  13),
  ('WorkFlowPro',   'in_progress','medium',  7200,  90,  14),
  ('GoalQuest',     'completed',  'low',       45, -12,  15),
  ('ProjectPulse',  'in_progress','high',   10080, 150,  16),
  ('TaskBridge',    'on_hold',    'medium',   600, 200,  17),
  ('VisionTrack',   'in_transit', 'medium', 21600, 260,  18)
) as v(title, status, priority, est, d, pos);

-- Designed tasks (Dashboard, Task Details, Kanban): 25010 onwards.
insert into public.tasks (title, description, status, priority, estimate_minutes, starts_at, due_at,
                          cover_image_url, board_position, created_by, completed_at)
select title, descr, status, priority, est, a.t0 + (s || ' hours')::interval, a.t0 + (d || ' hours')::interval,
       cover, pos, pg_temp.mid('amanda'),
       case when status = 'completed' then a.t0 - (c || ' hours')::interval end
from seed_anchor a, (values
  ('Creating Awesome Mobile Apps',
   'Follow the video tutorial above. Understand how to use each tool in the Figma application. Also learn how to make a good and correct design. Starting from spacing, typography, content, and many other design hierarchies. Then try to make it yourself with your imagination and inspiration.',
   'in_progress', 'high', 60, -2, 22, '/images/covers/mobile-apps.jpg', 1, 0),
  ('Creating Mobile App Design', 'Design the core screens of the learning mobile app.',
   'in_progress', 'medium', 4320, -24, 72, '/images/covers/mobile-app-design.jpg', 2, 0),
  ('Creating Perfect Website', 'Build the marketing website with responsive layouts.',
   'in_progress', 'medium', 5760, -48, 96, '/images/covers/perfect-website.jpg', 3, 0),
  ('Create User Persona',
   'This persona includes information about the customer''s demographics, behaviors, and needs. The user persona is a fictional character that represents the typical user of a product or service.',
   'todo', 'medium', 1440, 24, 120, null, 1, 0),
  ('Time Management',
   'Time management is the process of organizing and planning how to allocate your time between different tasks and activities. It allows you to work smarter, not harder, leading to greater productivity and reduced stress.',
   'todo', 'low', 600, 48, 168, null, 2, 0),
  ('Goal Setting',
   'The process of taking active steps to achieve your desired outcome. Maybe your dream is to become a teacher, musician or physical therapist. Each one of these dreams involves setting and reaching small (and big!) goals.',
   'in_progress', 'high', 2880, -12, 60, null, 4, 0),
  ('Work Planning',
   'The process of determining what an office intends to carry out for the term of a work cycle.',
   'completed', 'medium', 1440, -96, -20, null, 1, 30),
  ('Team Collaboration',
   'Encourages the input and opinions of each member of an organization and encourages collective participation in essential organization function.',
   'completed', 'medium', 2880, -120, -30, null, 2, 50),
  ('Focus and Concentration',
   'Focus refers to the ability to direct your attention towards a specific task, object or goal. It can also be used to describe the mental state of a person, indicating whether they are attentive or distracted.',
   'completed', 'low', 720, -72, -6, null, 3, 8),
  ('Create a Design System for Enum Project', 'Tokens, components and documentation for the Enum project.',
   'todo', 'high', 10080, 72, 240, null, 3, 0)
) as v(title, descr, status, priority, est, s, d, cover, pos, c);

-- Generated backlog to reach the 78 tasks the design reports.
insert into public.tasks (title, description, status, priority, estimate_minutes, starts_at, due_at,
                          board_position, created_by, completed_at)
select
  (array['Sprint Planning','Bug Bash','API Contract Review','Onboarding Flow','Landing Page Copy',
         'Accessibility Audit','Icon Refresh','Performance Budget','Release Notes','Analytics Events',
         'Design Review','Data Migration','Search Tuning','Billing Page','Email Templates',
         'Dark Mode Polish','Mobile Navigation','Settings Revamp','Usability Test','Roadmap Update'])[1 + (g % 20)]
    || ' #' || (g / 20 + 1),
  'Generated backlog item used to populate lists, filters and pagination.',
  st.status,
  (array['low','medium','high','urgent'])[1 + (g % 4)],
  (array[45, 120, 540, 1440, 4320, 10080])[1 + (g % 6)],
  a.t0 + ((g * 11) % 300 - 200 || ' hours')::interval,
  a.t0 + ((g * 11) % 300 - 100 || ' hours')::interval,
  100 + g,
  pg_temp.mid('amanda'),
  case when st.status = 'completed' then a.t0 - ((g * 7) % 160 + 1 || ' hours')::interval end
from seed_anchor a,
     generate_series(1, 59) as g,
     lateral (select (array['todo','in_progress','completed','completed','in_progress','on_hold','todo','in_transit'])
                     [1 + (g % 8)] as status) st;

-- Assignees.
insert into public.task_assignees (task_id, member_id, is_lead, assigned_at)
select pg_temp.tid(t), pg_temp.mid(u), lead, now() - (ord || ' hours')::interval
from (values
  ('Creating Awesome Mobile Apps', array['dennis.nzioki','amanda','jessy','mark','carolyn','alex.stanton','tessa','anna.white']),
  ('Creating Mobile App Design',   array['carolyn','jessy','mark','tessa','alex.stanton']),
  ('Creating Perfect Website',     array['jessy','adrian.fox','meera','amrin','sam']),
  ('Create User Persona',          array['alex.pearson','carolyn','daniel']),
  ('Time Management',              array['zara','amanda','mahi']),
  ('Goal Setting',                 array['nathaniel.sterling','amanda','jessy','mark','alice','tessa','daniel']),
  ('Work Planning',                array['zara','saran','david','meera']),
  ('Team Collaboration',           array['evelyn.archer']),
  ('Focus and Concentration',      array['amanda','elara.sinclair']),
  ('Create a Design System for Enum Project', array['matthews.perry','amanda']),
  ('ProjectPath',   array['meera']),
  ('TaskSprint',    array['amanda']),
  ('MilestoneMate', array['amrin','meera','sam','david']),
  ('PlanTrack',     array['tessa']),
  ('WorkFlowPro',   array['meera','sam','zara','mahi']),
  ('GoalQuest',     array['david']),
  ('ProjectPulse',  array['saran']),
  ('TaskBridge',    array['zara']),
  ('VisionTrack',   array['mahi'])
) as v(t, users),
lateral unnest(users) with ordinality as x(u, ord),
lateral (select ord = 1 as lead) l;

insert into public.task_assignees (task_id, member_id, is_lead)
select t.id, m.id, true
from public.tasks t
join lateral (select id from public.members
              where username <> 'amanda'
              order by md5(t.id::text || id::text) limit 1) m on true
where t.title like '% #%';

insert into public.task_assignees (task_id, member_id)
select t.id, pg_temp.mid('amanda') from public.tasks t
where t.title like '% #%' and t.task_number % 3 = 0
on conflict do nothing;

-- Tags (position 0 = the kanban label).
insert into public.task_tags (task_id, tag_id, position)
select pg_temp.tid(t), pg_temp.tagid(tag), (ord - 1)::smallint
from (values
  ('Creating Awesome Mobile Apps', array['UI UX Design','Apps Design']),
  ('Creating Mobile App Design',   array['UI UX Design']),
  ('Creating Perfect Website',     array['Web Developer']),
  ('Create User Persona',          array['Design System']),
  ('Time Management',              array['Typography']),
  ('Goal Setting',                 array['Development']),
  ('Work Planning',                array['Development']),
  ('Team Collaboration',           array['Typography']),
  ('Focus and Concentration',      array['Design System']),
  ('Create a Design System for Enum Project', array['Design System','UI UX Design'])
) as v(t, tags), lateral unnest(tags) with ordinality as x(tag, ord);

insert into public.task_tags (task_id, tag_id, position)
select t.id, (select id from public.tags order by name offset (t.task_number % 6) limit 1), 0
from public.tasks t where not exists (select 1 from public.task_tags tt where tt.task_id = t.id);

-- Checklists ("Essence of Assessment" / "Detail Task"). Done counts give the
-- designed progress values: 9/10 = 90 %, 8/13 = 62 %, 11/12 = 92 %.
insert into public.task_checklist_items (task_id, position, title, is_done)
select pg_temp.tid('Creating Awesome Mobile Apps'), ord - 1, item, ord <> 10
from unnest(array[
  'Understanding the tools in Figma', 'Understand the basics of making designs',
  'Designing a mobile application using figma', 'Presenting the design flow',
  'Creating a moodboard', 'Building a component library', 'Defining colour and type tokens',
  'Prototyping key interactions', 'Running a usability review', 'Preparing the developer handoff'
]) with ordinality as x(item, ord);

insert into public.task_checklist_items (task_id, position, title, is_done)
select pg_temp.tid('Creating Mobile App Design'), g - 1, 'Screen ' || g || ' layout', g <= 8
from generate_series(1, 13) g;

insert into public.task_checklist_items (task_id, position, title, is_done)
select pg_temp.tid('Creating Perfect Website'), g - 1, 'Section ' || g || ' build', g <= 11
from generate_series(1, 12) g;

insert into public.task_checklist_items (task_id, position, title, is_done)
select t.id, g - 1, 'Step ' || g, (g + t.task_number) % 3 = 0 or t.status = 'completed'
from public.tasks t, generate_series(1, 4) g
where not exists (select 1 from public.task_checklist_items i where i.task_id = t.id);

-- ---------------------------------------------------------------------- files
-- The 15 designed files first, then enough for 6 pages of 15.
insert into public.files (task_id, name, mime_type, size_bytes, object_name, uploaded_by, created_at)
select case when ord <= 3 then pg_temp.tid('Creating Awesome Mobile Apps') end,
       name, mime, 24000 + ord * 1311,
       md5('file-' || ord)::uuid || '/' || name,
       pg_temp.mid((array['amanda','jessy','mark','carolyn','dennis.nzioki'])[1 + ord % 5]),
       now() - (ord * 9 || ' hours')::interval
from unnest(array[
  'User Personas.csv', 'User Persona 1.pdf', 'User Personas3.ppt', 'Presentations.doc', 'Report_annual.pdf',
  'User Personas2.pdf', 'Presentations.doc', 'User Persona4.ppt', 'Comparative.pdf', 'Spreadsheet.csv',
  'presentation 1.ppt', 'Zidio development.doc', 'Zidio team.csv', 'Group 12.2.pdf', 'Pitch_sales.ppt'
]) with ordinality as x(name, ord),
lateral (select case lower(substring(name from '\.([A-Za-z0-9]+)$'))
                  when 'csv' then 'text/csv' when 'pdf' then 'application/pdf'
                  when 'ppt' then 'application/vnd.ms-powerpoint' when 'doc' then 'application/msword'
                end as mime) m;

insert into public.files (task_id, name, mime_type, size_bytes, object_name, uploaded_by, created_at)
select t.id, n.name, n.mime, 50000 + g * 977, md5('gen-file-' || g)::uuid || '/' || n.name,
       pg_temp.mid('amanda'), now() - (200 + g * 13 || ' hours')::interval
from generate_series(1, 70) g
join lateral (select id from public.tasks order by task_number offset (g % 78) limit 1) t on true
join lateral (
  select base || '_' || g || '.' || ext as name,
         case ext when 'pdf' then 'application/pdf' when 'doc' then 'application/msword'
                  when 'ppt' then 'application/vnd.ms-powerpoint' when 'html' then 'text/html'
                  else 'text/csv' end as mime
  from (select (array['Brief','Wireframes','Research','Specs','Minutes','Roadmap'])[1 + g % 6] as base,
               (array['pdf','doc','ppt','html','csv'])[1 + g % 5] as ext) z
) n on true;

-- --------------------------------------------------------------------- events
insert into public.events (kind, title, description, starts_at, ends_at, address_line, city, image_url,
                           meeting_url, color, guest_count, organizer_id)
select kind, title, descr, a.d0 + (s || ' minutes')::interval, a.d0 + (e || ' minutes')::interval,
       addr, city, img, url, color, guests, pg_temp.mid(org)
from seed_anchor a, (values
  -- Meetings today: one live now ("Now" + highlighted JOIN), one at 20:00.
  ('meeting', 'User Personas', 'Persona workshop for the mobile app.', 0, 60,
   null, null, null, 'https://meet.zidio.dev/user-personas', 'blue', 0, 'alex.pearson'),
  ('meeting', 'UI Palette', 'Review of the UI colour palette.', 20 * 60, 21 * 60,
   null, null, null, 'https://meet.zidio.dev/ui-palette', 'purple', 0, 'matthews.perry'),
  ('event', 'Design Conference', 'Annual design conference.', 2 * 1440 + 11 * 60 + 15, 2 * 1440 + 17 * 60,
   '123, Innovation Street', 'Bangalore', '/images/events/design-conference.jpg', null, 'purple', 12, 'amanda'),
  ('event', 'Weekend Festival', 'Community weekend festival.', 15 * 1440 + 17 * 60, 15 * 1440 + 23 * 60,
   '9A, Cyber Avenue, Whitefield', 'Bangalore', '/images/events/weekend-festival.jpg', null, 'pink', 17, 'jessy'),
  ('event', 'Design Education Expo', 'Three-day design education expo.', 19 * 1440 + 14 * 60, 21 * 1440 + 18 * 60,
   '12, Orbit Street, Rajajinagar', 'Bangalore', '/images/events/design-expo.jpg', null, 'orange', 11, 'carolyn'),
  ('event', 'DesignUp Summit', 'Design leadership summit.', 24 * 1440 + 17 * 60, 24 * 1440 + 21 * 60,
   '18, Gourmet Avenue, JP Nagar', 'Bangalore', '/images/events/designup.jpg', null, 'blue', 39, 'evelyn.archer'),
  ('meeting', 'Sprint Retro', 'Fortnightly retrospective.', 1440 + 10 * 60, 1440 + 11 * 60,
   null, null, null, 'https://meet.zidio.dev/retro', 'blue', 0, 'zara'),
  ('meeting', 'Roadmap Sync', 'Quarterly roadmap sync.', -1440 + 15 * 60, -1440 + 16 * 60,
   null, null, null, 'https://meet.zidio.dev/roadmap', 'purple', 0, 'nathaniel.sterling')
) as v(kind, title, descr, s, e, addr, city, img, url, color, guests, org);

-- The live meeting starts 10 minutes ago and runs for an hour.
update public.events
   set starts_at = now() - interval '10 minutes', ends_at = now() + interval '50 minutes'
 where title = 'User Personas';

insert into public.event_attendees (event_id, member_id)
select e.id, pg_temp.mid(u)
from (values
  ('User Personas',        array['amanda','jessy','mark','carolyn','alex.stanton','tessa','anna.white']),
  ('UI Palette',           array['amanda','daniel']),
  ('Design Conference',    array['amanda','jeremy.zucker','adrian.fox']),
  ('Weekend Festival',     array['amanda','mark','alice']),
  ('Design Education Expo',array['amanda','carolyn','matteo.laurent']),
  ('DesignUp Summit',      array['amanda','evelyn.archer','isla.bennett']),
  ('Sprint Retro',         array['amanda','zara','sam']),
  ('Roadmap Sync',         array['amanda','nathaniel.sterling'])
) as v(t, users)
join public.events e on e.title = v.t,
lateral unnest(users) as u;

-- ------------------------------------------------------------------ messaging
create temp table seed_chats (username text, ord int);
insert into seed_chats values
  ('evelyn.archer', 1), ('adrian.fox', 2), ('nathaniel.sterling', 3), ('jeremy.zucker', 4),
  ('elara.sinclair', 5), ('jason.stanley', 6), ('isla.bennett', 7), ('matteo.laurent', 8);

insert into public.conversations (pair_key)
select least(pg_temp.mid('amanda')::text, pg_temp.mid(username)::text) || ':' ||
       greatest(pg_temp.mid('amanda')::text, pg_temp.mid(username)::text)
from seed_chats;

insert into public.conversation_participants (conversation_id, member_id, last_read_at)
select c.id, p.member_id, null
from seed_chats s
join public.conversations c on c.pair_key like '%' || pg_temp.mid(s.username)::text || '%'
cross join lateral (values (pg_temp.mid('amanda')), (pg_temp.mid(s.username))) as p(member_id);

-- Evelyn Archer thread, as designed.
insert into public.messages (conversation_id, sender_id, body, attachment_path, created_at)
select c.id, pg_temp.mid(sender), body, att, now() - interval '3 minutes' + (seq * 15 || ' seconds')::interval
from public.conversations c,
     (values
       ('amanda',        'Morning Angelie, I have question about My Task', null, 1),
       ('evelyn.archer', 'Yes sure, Any problem with your assignment?', null, 2),
       ('amanda',        'How to make a responsive display from the dashboard?',
                          '6f1f6b9a-2a8c-4d0e-9a51-8f0f3b0c7a11/dashboard-laptop.jpg', 3),
       ('amanda',        'Is there a plugin to do this task?', null, 4),
       ('evelyn.archer', 'No plugins. You just have to make it smaller according to the size of the phone.', null, 5),
       ('evelyn.archer', 'Thank you very much. I''m glad you asked about the assignment', null, 6)
     ) as m(sender, body, att, seq)
where c.pair_key like '%' || pg_temp.mid('evelyn.archer')::text || '%';

-- Keep the designed ordering inside the same minute.
update public.messages m set created_at = m.created_at + (x.rn || ' seconds')::interval
from (select id, row_number() over (order by created_at, ctid) as rn from public.messages) x
where x.id = m.id;

-- One recent exchange per other conversation; odd ones end with "You: …".
insert into public.messages (conversation_id, sender_id, body, created_at)
select c.id,
       case when s.ord % 2 = 0 then pg_temp.mid('amanda') else pg_temp.mid(s.username) end,
       (array['Thank you very much. I''m glad you asked about the assignment',
              'Sure! let me tell you about what you need to do next.',
              'Thank''s. You are very helpful.',
              'Sure! let me teach you about the layout grid.',
              'Is there anything I can help? Just let me know.',
              'Sure! let me share about the new components.',
              'Okay. I know very well about it.',
              'Sure! let me tell you about the handoff.'])[s.ord],
       now() - (s.ord || ' minutes')::interval
from seed_chats s
join public.conversations c on c.pair_key like '%' || pg_temp.mid(s.username)::text || '%'
where s.username <> 'evelyn.archer';

-- Read state: conversations whose last message is mine are read by the other side;
-- the others are unread for me (red dot), except the Evelyn thread being viewed.
update public.conversation_participants cp
   set last_read_at = now()
  from public.conversations c
 where cp.conversation_id = c.id
   and cp.member_id <> pg_temp.mid('amanda');

-- ------------------------------------------------------------- notifications
delete from public.notifications;   -- confirmations emitted while seeding
insert into public.notifications (recipient_id, type, title, body, link_path, created_at)
select pg_temp.mid('amanda'), type, title, body, link, now() - (ord || ' minutes')::interval
from (values
  ('settings',          'Settings',          'Update Dashboard',              '/settings',     5),
  ('event_update',      'Event Update',      'An event date update again',    '/calendar',     20),
  ('profile',           'Profile',           'Update your profile',           '/?account=1',   45),
  ('application_error', 'Application Error', 'Check your running application', '/settings',    90),
  ('task_deadline',     'Task Deadline',     '"Creating Awesome Mobile Apps" is due soon', '/tasks/25010', 120)
) as v(type, title, body, link, ord);


-- ------------------------------------------------------------------- courses
insert into public.courses (name, code, instructor, description) values
  ('Human-Computer Interaction', 'CS340', 'Dr. Sarah Malik',
   'Principles of usable interface design: user research, prototyping and usability testing.'),
  ('Mobile Application Development', 'CS360', 'Dr. Omar Haddad',
   'Building native and cross-platform mobile apps, from layout to deployment.'),
  ('Web Engineering', 'CS320', 'Prof. Laila Nasser',
   'Front-end and back-end web development with modern frameworks and REST APIs.'),
  ('Software Project Management', 'SE410', 'Dr. Karim Fouad',
   'Planning, estimating and tracking software projects in agile teams.');

-- Spread the seeded tasks across the courses (every fifth task stays without a course).
with numbered as (
  select id, row_number() over (order by task_number) as n from public.tasks
), courses as (
  select id, row_number() over (order by code) - 1 as k, count(*) over () as total from public.courses
)
update public.tasks t
   set course_id = c.id
  from numbered x
  join courses c on c.k = (x.n % c.total)
 where t.id = x.id
   and x.n % 5 <> 0;

commit;
