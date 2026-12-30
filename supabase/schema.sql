create table public.rooms (code text primary key, state jsonb not null);
alter table public.rooms enable row level security;
revoke all on public.rooms from anon, authenticated;
grant select on public.rooms to authenticated;
create policy "members read" on public.rooms for select to authenticated
  using (state->'members' @> jsonb_build_array(jsonb_build_object('id', (select auth.uid())::text)));
alter publication supabase_realtime add table public.rooms;

create function public.create_room(p_name text) returns text language plpgsql security definer set search_path = '' as $$
declare c text; u text := auth.uid()::text;
begin
  if u is null or coalesce(length(trim(p_name)),0) not between 1 and 20 then raise exception 'Enter a nickname.'; end if;
  loop
    c := floor(100000 + random()*900000)::int::text;
    insert into public.rooms values (c, jsonb_build_object('code',c,'hostId',u,'members',jsonb_build_array(jsonb_build_object('id',u,'name',trim(p_name))),'queue','[]'::jsonb,'current',null,'playing',false,'progress',0))
      on conflict do nothing;
    if found then return c; end if;
  end loop;
end $$;

create function public.join_room(p_code text, p_name text) returns void language plpgsql security definer set search_path = '' as $$
declare s jsonb; m jsonb; u text := auth.uid()::text;
begin
  if u is null or coalesce(length(trim(p_name)),0) not between 1 and 20 then raise exception 'Enter a nickname.'; end if;
  select state into s from public.rooms where code = p_code for update;
  if s is null then raise exception 'No room has that code. Check it with your host.'; end if;
  select coalesce(jsonb_agg(x),'[]') into m from jsonb_array_elements(s->'members') x where x->>'id' <> u;
  if jsonb_array_length(m) >= 8 then raise exception 'That room is full.'; end if;
  if jsonb_array_length(m) = 0 then s := jsonb_set(s,'{hostId}',to_jsonb(u)); end if;
  update public.rooms set state = jsonb_set(s,'{members}', m || jsonb_build_object('id',u,'name',trim(p_name))) where code = p_code;
end $$;

create function public.room_action(p_code text, p_action text, p_payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare s jsonb; me jsonb; a jsonb; u text := auth.uid()::text; adv boolean := false;
begin
  select state into s from public.rooms where code = p_code for update;
  select x into me from jsonb_array_elements(s->'members') x where x->>'id' = u;
  if me is null then raise exception 'You are not in this room.'; end if;
  if p_action in ('toggle','next','tick','remove') and s->>'hostId' <> u then raise exception 'Only the host can do that.'; end if;
  if p_action = 'reserve' then
    if exists (select 1 from jsonb_array_elements((s->'queue') || jsonb_build_array(s->'current')) e
      where e->>'code' = p_payload->>'code' and e->'by'->>'id' = u) then raise exception 'You already reserved that song.'; end if;
    s := jsonb_set(s,'{queue}', (s->'queue') || jsonb_build_object('id',gen_random_uuid(),'code',p_payload->>'code','title',p_payload->>'title','artist',p_payload->>'artist','by',me));
    adv := s->'current' = 'null'::jsonb;
  elsif p_action = 'remove' then
    select coalesce(jsonb_agg(e),'[]') into a from jsonb_array_elements(s->'queue') e where e->>'id' <> p_payload->>'id';
    s := jsonb_set(s,'{queue}',a);
  elsif p_action = 'toggle' then s := jsonb_set(s,'{playing}', to_jsonb(not (s->>'playing')::boolean));
  elsif p_action = 'next' then adv := true;
  elsif p_action = 'tick' and (s->>'playing')::boolean then
    adv := (s->>'progress')::numeric >= 100;
    s := jsonb_set(s,'{progress}', to_jsonb((s->>'progress')::numeric + 0.5));
  elsif p_action = 'leave' then
    select coalesce(jsonb_agg(x),'[]') into a from jsonb_array_elements(s->'members') x where x->>'id' <> u;
    s := jsonb_set(s,'{members}',a);
    if s->>'hostId' = u then s := jsonb_set(s,'{hostId}', to_jsonb(coalesce(a->0->>'id',''))); end if;
  end if;
  if adv then
    s := s || jsonb_build_object('current', s->'queue'->0, 'queue', (s->'queue') - 0, 'playing', s->'queue'->0 is not null, 'progress', 0);
  end if;
  update public.rooms set state = s where code = p_code;
  return s;
end $$;

revoke execute on function public.create_room(text), public.join_room(text,text), public.room_action(text,text,jsonb) from public, anon;
grant execute on function public.create_room(text), public.join_room(text,text), public.room_action(text,text,jsonb) to authenticated;
