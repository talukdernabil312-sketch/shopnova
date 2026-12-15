-- Private, abuse-resistant referral attribution foundation.
create table if not exists private.bazarika_referral_codes (
 user_id uuid primary key references auth.users(id) on delete cascade,
 referral_code text not null unique,
 created_at timestamptz not null default now()
);
create table if not exists private.bazarika_referrals (
 id uuid primary key default gen_random_uuid(),
 referrer_id uuid not null references auth.users(id) on delete restrict,
 referred_user_id uuid not null unique references auth.users(id) on delete restrict,
 referral_code text not null,
 status text not null default 'registered' check(status in ('registered','qualified','rejected')),
 created_at timestamptz not null default now(),
 qualified_at timestamptz,
 constraint bazarika_no_self_referral check(referrer_id<>referred_user_id)
);
create index if not exists bazarika_referrals_referrer_created_idx on private.bazarika_referrals(referrer_id,created_at desc);
alter table private.bazarika_referral_codes enable row level security;
alter table private.bazarika_referrals enable row level security;
revoke all on private.bazarika_referral_codes,private.bazarika_referrals from public,anon,authenticated;
create or replace function private.bazarika_my_referral_summary()
returns jsonb language plpgsql security definer set search_path=''
as $f$
declare v_uid uuid:=auth.uid(); v_code text; v_count int; v_qualified int;
begin
 if v_uid is null then raise exception 'Sign in required' using errcode='42501'; end if;
 insert into private.bazarika_referral_codes(user_id,referral_code)
 values(v_uid,'ART'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)))
 on conflict(user_id) do nothing;
 select referral_code into v_code from private.bazarika_referral_codes where user_id=v_uid;
 select count(*)::int,count(*) filter(where status='qualified')::int into v_count,v_qualified
 from private.bazarika_referrals where referrer_id=v_uid;
 return jsonb_build_object('referral_code',v_code,'total_referrals',v_count,'qualified_referrals',v_qualified,
 'reward_points',0,'reward_program_status','tracking_only');
end;$f$;
create or replace function private.bazarika_apply_referral_code(p_code text)
returns jsonb language plpgsql security definer set search_path=''
as $f$
declare v_uid uuid:=auth.uid(); v_referrer uuid; v_code text;
begin
 if v_uid is null then raise exception 'Sign in required' using errcode='42501'; end if;
 v_code:=upper(trim(coalesce(p_code,'')));
 if v_code !~ '^ART[A-F0-9]{8}$' then raise exception 'Invalid referral code' using errcode='22023'; end if;
 select user_id into v_referrer from private.bazarika_referral_codes where referral_code=v_code;
 if v_referrer is null then raise exception 'Referral code not found' using errcode='22023'; end if;
 if v_referrer=v_uid then raise exception 'You cannot use your own referral code' using errcode='22023'; end if;
 if exists(select 1 from public.orders where user_id=v_uid) then raise exception 'Referral code must be applied before your first order' using errcode='22023'; end if;
 insert into private.bazarika_referrals(referrer_id,referred_user_id,referral_code)
 values(v_referrer,v_uid,v_code)
 on conflict(referred_user_id) do nothing;
 if not found then raise exception 'A referral has already been applied to this account' using errcode='23505'; end if;
 return jsonb_build_object('success',true,'message','Referral code applied successfully');
end;$f$;
revoke all on function private.bazarika_my_referral_summary() from public,anon;
revoke all on function private.bazarika_apply_referral_code(text) from public,anon;
grant execute on function private.bazarika_my_referral_summary() to authenticated;
grant execute on function private.bazarika_apply_referral_code(text) to authenticated;
create or replace function public.bazarika_my_referral_summary()
returns jsonb language sql volatile security invoker set search_path=''
as $f$ select private.bazarika_my_referral_summary(); $f$;
create or replace function public.bazarika_apply_referral_code(p_code text)
returns jsonb language sql security invoker set search_path=''
as $f$ select private.bazarika_apply_referral_code(p_code); $f$;
revoke all on function public.bazarika_my_referral_summary() from public,anon;
revoke all on function public.bazarika_apply_referral_code(text) from public,anon;
grant usage on schema private to authenticated;
grant execute on function public.bazarika_my_referral_summary() to authenticated;
grant execute on function public.bazarika_apply_referral_code(text) to authenticated;
