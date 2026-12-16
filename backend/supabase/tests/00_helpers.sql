-- Minimal assertion helpers (pgTAP is not installable in this environment).
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.ok(p_cond boolean, p_desc text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then
    raise exception 'FAIL: %', p_desc;
  end if;
  raise notice 'ok - %', p_desc;
end $$;

-- Expects p_sql to fail with SQLSTATE p_state (or any error when p_state is null).
create or replace function tests.throws(p_sql text, p_state text, p_desc text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if p_state is null or sqlstate = p_state then
      raise notice 'ok - % (% %)', p_desc, sqlstate, sqlerrm;
      return;
    end if;
    raise exception 'FAIL: % — expected %, got % %', p_desc, p_state, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL: % — statement succeeded but should have failed', p_desc;
end $$;

create or replace function tests.lives(p_sql text, p_desc text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise notice 'ok - %', p_desc;
exception when others then
  raise exception 'FAIL: % — % %', p_desc, sqlstate, sqlerrm;
end $$;

-- Rows affected by a statement (RLS hides rows rather than raising).
create or replace function tests.affected(p_sql text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;

grant execute on all functions in schema tests to anon, authenticated;
