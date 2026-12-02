create schema cfo_private;
revoke all on schema cfo_private from public, anon, authenticated;
create table cfo_private.household (
  id boolean primary key default true check (id),
  key_hash text not null,
  version integer not null default 0,
  state jsonb not null
);
create table cfo_private.login_window (
  minute bigint primary key,
  attempts integer not null
);
create table cfo_private.session (
  token_hash text primary key,
  expires_at timestamptz not null
);
alter table cfo_private.household enable row level security;
alter table cfo_private.login_window enable row level security;
alter table cfo_private.session enable row level security;
revoke all on all tables in schema cfo_private from public, anon, authenticated;

create function public.cfo_gateway(
  gateway_key text, action text, session_hash text default null,
  expected_version integer default null, new_state jsonb default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  result jsonb;
  window_id bigint := floor(extract(epoch from now()) / 900);
  attempts integer;
begin
  if not exists (
    select 1 from cfo_private.household h
    where h.key_hash = encode(sha256(convert_to(gateway_key, 'UTF8')), 'hex')
  ) then
    raise insufficient_privilege;
  end if;
  if action = 'attempt' then
    delete from cfo_private.login_window where minute < window_id - 1;
    insert into cfo_private.login_window values (window_id, 1)
    on conflict (minute) do update set attempts = least(cfo_private.login_window.attempts + 1, 9)
    returning login_window.attempts into attempts;
    return to_jsonb(attempts <= 8);
  end if;
  if action = 'login' then
    delete from cfo_private.session where expires_at <= now();
    insert into cfo_private.session values (session_hash, now() + interval '7 days');
    return 'true'::jsonb;
  end if;
  if action = 'logout' then
    delete from cfo_private.session s where s.token_hash = session_hash;
    return 'true'::jsonb;
  end if;
  if not exists (
    select 1 from cfo_private.session s where s.token_hash = session_hash and s.expires_at > now()
  ) then return null; end if;
  if action = 'read' then
    select jsonb_build_object('version', version, 'state', state)
    into result from cfo_private.household;
  elsif action = 'write' then
    update cfo_private.household h set state = new_state, version = h.version + 1
    where h.version = expected_version
    returning jsonb_build_object('version', h.version, 'state', h.state) into result;
  else raise invalid_parameter_value;
  end if;
  return result;
end;
$$;
revoke all on function public.cfo_gateway(text,text,text,integer,jsonb) from public, anon, authenticated;
grant execute on function public.cfo_gateway(text,text,text,integer,jsonb) to anon;
