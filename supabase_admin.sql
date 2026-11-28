-- =====================================================================
-- supabase_admin.sql — وين؟ | محرّر الأدمن المتقدم (إعدادات التطبيق عن بُعد)
-- idempotent: آمن للتشغيل أكثر من مرة. شغّله بعد supabase_vehicles.sql
--  - جدول app_config (مفتاح/قيمة JSON) لا يُقرأ ولا يُكتب إلا عبر الدوال أدناه
--  - app_config_get(): يقرؤها الجميع (بما فيهم الزائر) — لذلك لا تضع فيها أسراراً أبداً
--  - admin_set_config / admin_reset_config / admin_config_log: للمدير فقط + سجل تدقيق
-- =====================================================================
begin;

create table if not exists public.app_config (
  key text primary key check (key ~ '^[a-z][a-z_]{1,30}$'),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create table if not exists public.app_config_log (
  id bigserial primary key,
  key text not null,
  old_value jsonb,
  new_value jsonb,
  by_user uuid,
  at timestamptz not null default now()
);
alter table public.app_config enable row level security;
alter table public.app_config_log enable row level security;
revoke all on public.app_config, public.app_config_log from anon, authenticated;
revoke all on sequence public.app_config_log_id_seq from anon, authenticated;
create index if not exists app_config_log_at_idx on public.app_config_log (at desc);

-- يقرؤها كل العملاء: كائن واحد + رقم نسخة (لتخزينها مؤقتاً على الجهاز)
create or replace function public.app_config_get() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
         || jsonb_build_object('_v', coalesce(extract(epoch from max(updated_at))::bigint, 0))
  from public.app_config;
$$;
revoke all on function public.app_config_get() from public;
grant execute on function public.app_config_get() to anon, authenticated;

create or replace function public.admin_set_config(p_key text, p_value jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare old jsonb;
begin
  if not public.is_admin() then raise exception 'غير مصرّح'; end if;
  if p_key is null or p_key not in ('services','theme','texts','notice','maintenance','support','hide','flags') then raise exception 'مفتاح غير مسموح'; end if;
  if p_value is null or jsonb_typeof(p_value) not in ('object','array') then raise exception 'القيمة يجب أن تكون كائناً أو مصفوفة'; end if;
  if length(p_value::text) > 30000 then raise exception 'القيمة كبيرة جداً'; end if;
  if p_key in ('texts','hide') and jsonb_typeof(p_value) <> 'array' then raise exception 'يجب أن تكون قائمة'; end if;
  if p_key in ('texts','hide') and jsonb_array_length(p_value) > 80 then raise exception 'عدد العناصر كبير'; end if;
  select value into old from public.app_config where key = p_key;
  insert into public.app_config(key, value, updated_at, updated_by) values (p_key, p_value, now(), (select auth.uid()))
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
  insert into public.app_config_log(key, old_value, new_value, by_user) values (p_key, old, p_value, (select auth.uid()));
end $$;

create or replace function public.admin_reset_config(p_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare old jsonb;
begin
  if not public.is_admin() then raise exception 'غير مصرّح'; end if;
  select value into old from public.app_config where key = p_key;
  delete from public.app_config where key = p_key;
  -- نرفع رقم النسخة حتى تُحدَّث الأجهزة المخزّنة
  insert into public.app_config(key, value, updated_at) values ('flags', coalesce((select value from public.app_config where key = 'flags'), '{}'::jsonb), now())
  on conflict (key) do update set updated_at = now();
  insert into public.app_config_log(key, old_value, new_value, by_user) values (p_key, old, null, (select auth.uid()));
end $$;

create or replace function public.admin_config_log() returns table(id bigint, key text, at timestamptz, by_name text, new_value jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'غير مصرّح'; end if;
  return query select l.id, l.key, l.at, p.full_name, l.new_value
    from public.app_config_log l left join public.profiles p on p.id = l.by_user order by l.at desc limit 40;
end $$;

revoke all on function public.admin_set_config(text, jsonb), public.admin_reset_config(text), public.admin_config_log() from public, anon;
grant execute on function public.admin_set_config(text, jsonb), public.admin_reset_config(text), public.admin_config_log() to authenticated;

commit;
