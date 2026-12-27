create or replace function public.chess_sync_seat(pin text, ticket text, match_id uuid, heartbeat boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  rec public.chess_rooms%rowtype;
  room jsonb; me jsonb; rival jsonb; clocks jsonb;
  seat int; stamp bigint; turns jsonb;
begin
  if uid is null or ticket !~ '^[0-9a-f]{32}$' or pin is null or length(pin)>36
    or public.chess_account_blocked(uid) then return null; end if;
  select * into rec from public.chess_rooms where code=pin and expires_at>now();
  room:=rec.state;
  if room->>'id' is distinct from match_id::text or match_id is null or room->>'start' is null
    or room->>'result' is not null or jsonb_array_length(room->'players')<>2 then return null; end if;
  if room#>>'{players,0,id}'=uid::text then seat:=0;
  elsif room#>>'{players,1,id}'=uid::text then seat:=1;
  else return null; end if;
  me:=room->'players'->seat;
  rival:=room->'players'->(1-seat);
  if ticket is null or me->>'token' is distinct from ticket then return null; end if;
  stamp:=floor(extract(epoch from clock_timestamp())*1000);
  if (room->>'deadline')::bigint<=stamp or least((me->>'seen')::bigint,(rival->>'seen')::bigint)+60000<=stamp then
    return null;
  end if;
  if heartbeat then
    if (me->>'seen')::bigint+8000<=stamp then
      update public.chess_rooms set
        state=jsonb_set(state,array['players',seat::text,'seen'],to_jsonb(stamp)),
        revision=gen_random_uuid(),
        expires_at=now()+case when room->>'online'='true' then interval '30 minutes' else interval '3 minutes' end
      where code=pin and revision=rec.revision and expires_at>now();
      if not found then return null; end if;
    end if;
    return jsonb_build_object('alive',true,'revision',room->'version');
  end if;
  clocks:=room->'clocks';
  if room->>'deadline' is not null then
    clocks:=jsonb_set(clocks,array[room->>'turn'],to_jsonb((room->>'deadline')::bigint-stamp));
  end if;
  select coalesce(jsonb_agg(m->0 order by ord),'[]') into turns
    from jsonb_array_elements(room->'moves') with ordinality as steps(m,ord);
  return jsonb_build_object('code',pin,'online',room->'online','version',room->'version',
    'time',room->'time','analysis',room->'analysis','myRating',me#>'{profile,rating}',
    'nickname',me#>'{profile,nickname}','myVerifiedCat',public.chess_verified_cat((me->>'id')::uuid),
    'rival',coalesce(rival->'profile','{}'::jsonb) || jsonb_build_object('verified_cat',public.chess_verified_cat((rival->>'id')::uuid)),'clocks',clocks,
    'side',me->'side','army',me->'army','opponent',rival->'army','id',match_id,
    'moves',turns,'openingMs',case when room->>'firstMoveDeadline' is not null then
      greatest(0,(room->>'firstMoveDeadline')::bigint-stamp) end,'ready',true,'result',null,'again',room->'again','departed',room->'departed');
end $$;

create or replace function public.notify_chess_room() returns trigger
language plpgsql security definer set search_path = '' as $$
declare room jsonb; delta jsonb;
begin
  if tg_op = 'UPDATE' and old.state->'version' = new.state->'version' then return null; end if;
  if tg_op = 'DELETE' then room := old.state; else room := new.state; end if;
  if tg_op = 'UPDATE' and room->>'start' is not null and room->>'result' is null
      and room->>'id' = old.state->>'id'
      and jsonb_array_length(room->'moves') = jsonb_array_length(old.state->'moves') + 1 then
    delta := jsonb_build_object(
      'id',room->'id','version',room->'version','ply',jsonb_array_length(old.state->'moves'),
      'uci',room#>'{moves,-1,0}','clocks',room->'clocks',
      'openingMs',case when room->>'firstMoveDeadline' is not null then
        greatest(0,(room->>'firstMoveDeadline')::bigint-floor(extract(epoch from clock_timestamp())*1000)) end);
  end if;
  insert into public.chess_updates(ticket, user_id, move_delta)
  select p->>'token', (p->>'id')::uuid, delta from jsonb_array_elements(coalesce(room->'players', '[]'::jsonb)) p
  join auth.users u on u.id = (p->>'id')::uuid
  on conflict(ticket) do update set touched_at = now(), move_delta = excluded.move_delta where chess_updates.user_id = excluded.user_id;
  return null;
end;
$$;
