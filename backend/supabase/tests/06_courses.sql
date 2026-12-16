-- Courses: seed data, anon CRUD within the column grants, validation, and
-- the tasks.course_id link (ON DELETE SET NULL, exposed by task_overview).

select tests.ok((select count(*) from courses) = 4, 'seed has 4 courses');
select tests.ok((select count(*) from tasks where course_id is not null) > 0, 'seeded tasks are linked to courses');

set local role anon;

select tests.ok((select count(*) from courses) = 4, 'anon reads courses');
select tests.lives($$insert into courses (name, code, instructor, description)
                     values ('Test Course', 'TST100', 'Dr. Test', 'desc')$$, 'anon can create a course');
select tests.lives($$update courses set instructor = 'Dr. Other' where code = 'TST100'$$, 'anon can update a course');
select tests.ok((select instructor from courses where code = 'TST100') = 'Dr. Other', 'course update is stored');
select tests.throws($$insert into courses (name, code, instructor) values ('Dup', 'tst100', 'X')$$,
                    '23505', 'course codes are unique, ignoring case');
select tests.throws($$insert into courses (name, code, instructor) values ('  ', 'EMPTY1', 'X')$$,
                    '23514', 'course name is required');
select tests.throws($$update courses set created_at = now() where code = 'TST100'$$,
                    '42501', 'anon cannot write created_at');

-- Link a task, check the view, then delete the course: the task stays, unlinked.
select tests.lives($$update tasks set course_id = (select id from courses where code = 'TST100')
                     where task_number = (select min(task_number) from tasks)$$, 'anon can set a task course');
select tests.ok((select course_code from task_overview where task_number = (select min(task_number) from tasks)) = 'TST100',
                'task_overview exposes the course');
select tests.lives($$delete from courses where code = 'TST100'$$, 'anon can delete a course');
select tests.ok((select course_id from tasks where task_number = (select min(task_number) from tasks)) is null,
                'deleting a course keeps its tasks without a course');
