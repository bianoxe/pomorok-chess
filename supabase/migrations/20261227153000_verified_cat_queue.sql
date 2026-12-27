-- Give the verified account first pick among currently eligible seats.
create or replace function public.chess_enter_queue(p_player uuid, p_ticket text, p_army jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  stamp timestamptz; ms bigint; entry public.chess_queue%rowtype;
  first public.chess_queue%rowtype; second public.chess_queue%rowtype;
  room text; match_id uuid; white boolean;
begin
  perform pg_advisory_xact_lock(5038147);
  stamp := clock_timestamp(); ms := floor(extract(epoch from stamp) * 1000);
  if public.chess_account_blocked(p_player) then return jsonb_build_object('status', 'blocked'); end if;
  if exists(select 1 from public.chess_queue where ticket = p_ticket and (user_id <> p_player or status = 'cancelled')) then
    return jsonb_build_object('status', 'cancelled');
  end if;
  -- Preserve active rooms created before this migration.
  select code into room from public.chess_rooms where expires_at > stamp and state ? 'id' and state->>'online' = 'true'
    and state->>'result' is null and state->'players' @> jsonb_build_array(jsonb_build_object('id', p_player))
    order by expires_at desc limit 1;
  if found then return jsonb_build_object('status', 'room', 'code', room); end if;
  update public.chess_queue set status = 'failed', ended_at = stamp, reason = 'room_expired'
    where user_id = p_player and status in ('paired','started');
  update public.chess_queue set status = 'expired', ended_at = stamp, reason = 'lease_expired'
    where status = 'waiting' and seen < stamp - interval '60 seconds'
      and not (user_id = p_player and ticket = p_ticket);
  select * into entry from public.chess_queue where user_id = p_player and status = 'waiting';
  if not found then
    insert into public.chess_queue as q(ticket, user_id, army, skill, queued_at, seen, status)
    values(p_ticket, p_player, p_army, coalesce((select skill from public.chess_ratings where user_id = p_player), 1000), stamp, stamp, 'waiting')
    on conflict(ticket) do update set status = 'waiting', queued_at = stamp, seen = stamp, army = excluded.army, skill = excluded.skill,
      ended_at = null, reason = null, paired_at = null, started_at = null, room_code = null where q.status in ('expired','failed')
    returning * into entry;
    if not found then return jsonb_build_object('status', 'cancelled'); end if;
  else
    update public.chess_queue set seen = stamp where ticket = entry.ticket;
  end if;

  select a.* into first from public.chess_queue a
  where a.status = 'waiting' and a.seen >= stamp - interval '25 seconds' and not public.chess_account_blocked(a.user_id)
    and exists(select 1 from public.chess_queue b
      where b.status = 'waiting' and b.user_id <> a.user_id and b.seen >= stamp - interval '25 seconds'
        and not public.chess_account_blocked(b.user_id) and (
          public.chess_verified_cat(a.user_id) or public.chess_verified_cat(b.user_id)
          or abs(a.skill - b.skill) <= least(public.chess_rating_window(extract(epoch from stamp - a.queued_at)),
                                           public.chess_rating_window(extract(epoch from stamp - b.queued_at)))
          or greatest(extract(epoch from stamp - a.queued_at), extract(epoch from stamp - b.queued_at)) >= 45
          and least(extract(epoch from stamp - a.queued_at), extract(epoch from stamp - b.queued_at)) >= 8))
  order by public.chess_verified_cat(a.user_id) desc, a.queued_at, a.ticket limit 1;
  if found then
    select b.* into second from public.chess_queue b
      where b.status = 'waiting' and b.user_id <> first.user_id and b.seen >= stamp - interval '25 seconds'
        and not public.chess_account_blocked(b.user_id) and (
          public.chess_verified_cat(first.user_id) or public.chess_verified_cat(b.user_id)
          or abs(first.skill - b.skill) <= least(public.chess_rating_window(extract(epoch from stamp - first.queued_at)),
                                              public.chess_rating_window(extract(epoch from stamp - b.queued_at)))
          or greatest(extract(epoch from stamp - first.queued_at), extract(epoch from stamp - b.queued_at)) >= 45
          and least(extract(epoch from stamp - first.queued_at), extract(epoch from stamp - b.queued_at)) >= 8)
      order by abs(first.skill - b.skill), b.queued_at, b.ticket limit 1;
    room := gen_random_uuid()::text; match_id := gen_random_uuid(); white := random() < .5;
    insert into public.chess_rooms(code, revision, expires_at, state) values(room, gen_random_uuid(), stamp + interval '90 seconds',
      jsonb_build_object('code', room, 'online', true, 'analysis', false, 'time', 5, 'id', match_id, 'version', 1,
        'created', floor(extract(epoch from first.queued_at) * 1000), 'secondQueued', floor(extract(epoch from second.queued_at) * 1000),
        'paired', ms, 'moves', '[]'::jsonb, 'again', '[]'::jsonb, 'ready', '[]'::jsonb, 'result', null,
        'players', jsonb_build_array(
          jsonb_build_object('id', first.user_id, 'token', first.ticket, 'army', first.army, 'side', case when white then 'w' else 'b' end, 'seen', ms),
          jsonb_build_object('id', second.user_id, 'token', second.ticket, 'army', second.army, 'side', case when white then 'b' else 'w' end, 'seen', ms))));
    update public.chess_queue set status = 'paired', room_code = room, paired_at = stamp
      where ticket in (first.ticket, second.ticket);
    if entry.ticket in (first.ticket, second.ticket) then return jsonb_build_object('status', 'room', 'code', room); end if;
  end if;
  return jsonb_build_object('status', 'waiting', 'ticket', entry.ticket, 'army', entry.army,
    'queuedAt', floor(extract(epoch from entry.queued_at) * 1000));
end;
$$;
