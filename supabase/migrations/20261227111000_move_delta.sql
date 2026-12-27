-- Keep the existing per-user RLS, ticket filter and legacy invalidation event.
-- Never publish room.state: it contains both players' credentials.
alter table public.chess_updates add column if not exists move_delta jsonb;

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
      'uci',room#>'{moves,-1,0}','clocks',room->'clocks');
  end if;
  insert into public.chess_updates(ticket, user_id, move_delta)
  select p->>'token', (p->>'id')::uuid, delta from jsonb_array_elements(coalesce(room->'players', '[]'::jsonb)) p
  join auth.users u on u.id = (p->>'id')::uuid
  on conflict(ticket) do update set touched_at = now(), move_delta = excluded.move_delta where chess_updates.user_id = excluded.user_id;
  return null;
end;
$$;
