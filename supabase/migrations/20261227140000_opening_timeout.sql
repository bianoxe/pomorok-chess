CREATE OR REPLACE FUNCTION public.dispatch_chess_clockwork()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare codes text[]; url text; secret text;
begin
  -- Requeue stale pairings locally even when the HTTP worker cannot reach the rules service.
  -- The room trigger returns only recently active tickets to the queue.
  with stale as (
    select code,revision from public.chess_rooms
    where state->>'online'='true' and state ? 'id' and not (state ? 'start')
      and state->>'result' is null
      and (state->>'paired')::bigint + 45000 <= extract(epoch from now())*1000
    order by expires_at limit 80 for update skip locked
  )
  delete from public.chess_rooms r using stale
    where r.code=stale.code and r.revision=stale.revision;
  select array_agg(code) into codes from (
    select code from public.chess_rooms where expires_at > now() and state ? 'id'
      and state->>'result' is null and (
        (state->>'firstMoveDeadline')::bigint <= extract(epoch from clock_timestamp()) * 1000
        or (state->>'deadline')::bigint <= extract(epoch from clock_timestamp()) * 1000
        or exists(select 1 from jsonb_array_elements(state->'players') p
          where (p->>'seen')::bigint + 60000
            <= extract(epoch from clock_timestamp()) * 1000)
      ) order by expires_at limit 80
  ) due;
  if codes is null then return; end if;
  select decrypted_secret into url from vault.decrypted_secrets where name = 'chess_clockwork_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'chess_clockwork_key';
  if url is null or secret is null then return; end if;
  perform net.http_post(url, jsonb_build_object('action', 'clockwork', 'codes', codes),
    headers => jsonb_build_object('Content-Type', 'application/json', 'x-chess-clockwork', secret), timeout_milliseconds => 12000);
end;
$function$
;
