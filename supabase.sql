begin;
create table if not exists public.family_state(id uuid primary key default gen_random_uuid(), revision integer not null default 0, payload jsonb not null default '{}'::jsonb);
create table if not exists public.family_members(family_id uuid references public.family_state(id), user_id uuid references auth.users(id), primary key(family_id,user_id));
alter table public.family_state enable row level security;
alter table public.family_members enable row level security;
revoke all on public.family_state, public.family_members from anon, authenticated;
grant select on public.family_state, public.family_members to authenticated;
drop policy if exists own_membership on public.family_members;
create policy own_membership on public.family_members for select to authenticated using(user_id=auth.uid());
drop policy if exists family_read on public.family_state;
create policy family_read on public.family_state for select to authenticated using(exists(select 1 from public.family_members m where m.family_id=family_state.id and m.user_id=auth.uid()));
create or replace function public.update_family(fid uuid, expected integer, data jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare v integer; k text;
begin
if not exists(select 1 from public.family_members where family_id=fid and user_id=auth.uid()) then raise exception 'Forbidden'; end if;
if data is null or jsonb_typeof(data)<>'object' or octet_length(data::text)>5000000 then raise exception 'Invalid payload'; end if;
for k in select jsonb_object_keys(data) loop
if k not in ('ops','limits','goals','deposits','accounts','incomePlans') or jsonb_typeof(data->k)<>'array' then raise exception 'Invalid collection'; end if;
if exists(select 1 from jsonb_array_elements(data->k) x where x->>'budget' is distinct from 'Семейный') then raise exception 'Private record'; end if;
end loop;
update public.family_state set payload=data,revision=revision+1 where id=fid and revision=expected returning revision into v;
if v is null then raise exception 'Conflict'; end if; return v;
end $$;
revoke all on function public.update_family(uuid,integer,jsonb) from public;
grant execute on function public.update_family(uuid,integer,jsonb) to authenticated;
-- После создания двух пользователей замените UUID и выполните отдельно:
-- with f as (insert into public.family_state default values returning id) insert into public.family_members select id, u from f cross join (values ('UUID-1'::uuid),('UUID-2'::uuid)) as users(u);

commit;
                                                                                                                                                                                                                                  	   