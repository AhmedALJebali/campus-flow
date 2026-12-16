-- 0005 · Calendar events and Dashboard "Meetings today".

create table public.events (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null default 'event' check (kind in ('meeting', 'event')),
  title         text not null check (char_length(btrim(title)) between 1 and 150),
  description   text check (description is null or char_length(description) <= 2000),
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  all_day       boolean not null default false,
  address_line  text check (address_line is null or char_length(address_line) <= 200),
  city          text check (city is null or char_length(city) <= 100),
  image_url     text,
  meeting_url   text check (meeting_url is null or meeting_url ~ '^https://'),
  color         text not null default 'purple' check (color in ('purple', 'pink', 'orange', 'blue')),
  guest_count   int  not null default 0 check (guest_count between 0 and 100000),
  organizer_id  uuid references public.members (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint events_end_after_start check (ends_at >= starts_at)
);

create index events_starts_at_idx on public.events (starts_at);
create index events_range_idx     on public.events using gist (tstzrange(starts_at, ends_at, '[]'));

create trigger events_set_updated_at before update on public.events
  for each row execute function app.set_updated_at();

alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant select, delete on public.events to anon, authenticated;
grant insert (kind, title, description, starts_at, ends_at, all_day, address_line, city,
              image_url, meeting_url, color, guest_count, organizer_id)
  on public.events to anon, authenticated;
grant update (kind, title, description, starts_at, ends_at, all_day, address_line, city,
              image_url, meeting_url, color, guest_count, organizer_id)
  on public.events to anon, authenticated;
create policy events_select on public.events for select to anon, authenticated using (true);
create policy events_insert on public.events for insert to anon, authenticated with check (true);
create policy events_update on public.events for update to anon, authenticated using (true) with check (true);
create policy events_delete on public.events for delete to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
create table public.event_attendees (
  event_id   uuid not null references public.events (id) on delete cascade,
  member_id  uuid not null references public.members (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, member_id)
);
create index event_attendees_member_idx on public.event_attendees (member_id);

alter table public.event_attendees enable row level security;
revoke all on public.event_attendees from anon, authenticated;
grant select, delete on public.event_attendees to anon, authenticated;
grant insert (event_id, member_id) on public.event_attendees to anon, authenticated;
create policy event_attendees_select on public.event_attendees for select to anon, authenticated using (true);
create policy event_attendees_insert on public.event_attendees for insert to anon, authenticated with check (true);
create policy event_attendees_delete on public.event_attendees for delete to anon, authenticated using (true);
