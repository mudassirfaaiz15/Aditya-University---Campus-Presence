create table public.campus_chat_limits (
 user_id uuid primary key references public.profiles on delete cascade,
 started_at timestamptz not null, calls integer not null
);
alter table public.campus_chat_limits enable row level security;
revoke all on public.campus_chat_limits from anon,authenticated;
create function campus_private.claim_chat() returns boolean language plpgsql security definer set search_path='' as $$
declare used integer;
begin
 if not campus_private.member() then return false; end if;
 insert into public.campus_chat_limits values(auth.uid(),now(),1)
 on conflict(user_id) do update
 set started_at=case when campus_chat_limits.started_at<=now()-interval '1 minute' then now() else campus_chat_limits.started_at end,
 calls=case when campus_chat_limits.started_at<=now()-interval '1 minute' then 1 else campus_chat_limits.calls+1 end
 where campus_chat_limits.calls<12 or campus_chat_limits.started_at<=now()-interval '1 minute'
 returning calls into used;
 return used is not null;
end $$;
create function public.claim_campus_chat() returns boolean language sql security invoker set search_path='' as $$ select campus_private.claim_chat() $$;
revoke execute on function campus_private.claim_chat(),public.claim_campus_chat() from public,anon;
grant execute on function campus_private.claim_chat(),public.claim_campus_chat() to authenticated;
