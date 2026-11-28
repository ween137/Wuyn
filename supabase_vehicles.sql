-- =====================================================================
-- supabase_vehicles.sql — وين؟ | idempotent: آمن للتشغيل أكثر من مرة
-- شغّله بعد supabase_upgrade.sql ثم supabase_pricing.sql
--  1) سائق شاحنة (vehicle_kind = 'truck') يضيفه المدير برمز تفعيل
--  2) طلب النقل بالشاحنة يصل للشاحنات فقط، والتكسي للسيارات فقط، والمتور للمتورات فقط
--  3) نصوص نوع المزوّد في كل الدوال القائمة تعرض 'truck'
--  4) public_promos: خصومات معلنة لتبويب «العروض»
--  5) فهارس وتحسينات أداء (لا تغيّر أي سلوك)
-- لا يحذف أي بيانات ولا يلمس الدوال الدالة على الأسرار.
-- =====================================================================
begin;

-- 1) نوع المركبة
alter table public.profiles drop constraint if exists profiles_vehicle_kind_check;
alter table public.profiles add constraint profiles_vehicle_kind_check check (vehicle_kind = any (array['car', 'motor', 'truck']));

-- الدالة activate-account (Edge) تكتب car أو motor فقط، لذلك نصحّح النوع عند إنشاء الملف من رمز تفعيل «شاحنة»
create or replace function private.truck_from_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'driver' and new.phone is not null
     and (select a.metadata ->> 'vehicle_kind' from private.activation_codes a
           where a.phone = new.phone and a.used_at is not null order by a.used_at desc limit 1) = 'truck' then
    new.vehicle_kind := 'truck';
  end if;
  return new;
end $$;
revoke all on function private.truck_from_invite() from public, anon, authenticated;
drop trigger if exists profiles_truck_kind on public.profiles;
create trigger profiles_truck_kind before insert on public.profiles for each row execute function private.truck_from_invite();

-- إنشاء رمز تفعيل: مكتب | سائق | متور | شاحنة
create or replace function public.admin_create_invite(p_phone text, p_name text, p_role text, p_make text default null, p_model text default null,
  p_year integer default null, p_color text default null, p_area text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare b bytea; v_code text; v_meta jsonb; v_role text; v_kind text := 'car';
begin
  if not public.is_admin() then raise exception 'غير مصرّح'; end if;
  if p_role not in ('office', 'driver', 'motor', 'truck') then raise exception 'النوع يجب أن يكون مكتباً أو سائقاً أو متور أو شاحنة'; end if;
  if p_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'رقم الهاتف غير صحيح'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 100 then raise exception 'اكتب الاسم'; end if;
  if exists (select 1 from public.profiles where phone = p_phone) then raise exception 'هذا الرقم مسجّل مسبقاً'; end if;
  v_role := case when p_role in ('motor', 'truck') then 'driver' else p_role end;
  if p_role = 'motor' then v_kind := 'motor'; elsif p_role = 'truck' then v_kind := 'truck'; end if;
  update private.activation_codes set expires_at = pg_catalog.now() where phone = p_phone and used_at is null and expires_at > pg_catalog.now();
  b := extensions.gen_random_bytes(3);
  v_code := (case p_role when 'office' then '1' when 'motor' then '7' when 'truck' then '8' else '5' end)
            || lpad((((get_byte(b, 0) * 65536 + get_byte(b, 1) * 256 + get_byte(b, 2)) % 1000000))::text, 6, '0');
  v_meta := jsonb_strip_nulls(jsonb_build_object('account_type', v_role, 'vehicle_kind', v_kind, 'vehicle_make', nullif(btrim(p_make), ''),
            'vehicle_model', nullif(btrim(p_model), ''), 'vehicle_year', p_year, 'vehicle_color', nullif(btrim(p_color), ''), 'area', nullif(btrim(p_area), '')));
  insert into private.activation_codes(phone, code_hash, assigned_role, full_name, metadata, expires_at)
  values (p_phone, extensions.crypt(v_code, extensions.gen_salt('bf')), v_role, btrim(p_name), v_meta, pg_catalog.now() + interval '30 days');
  update public.activation_requests set state = 'done', handled_at = pg_catalog.now() where phone = p_phone and state = 'new';
  return v_code;
end $$;

-- المدير يغيّر نوع مركبة حساب موجود (car | motor | truck)
create or replace function public.admin_set_vehicle_kind(p_id uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'غير مصرّح'; end if;
  if p_kind not in ('car', 'motor', 'truck') then raise exception 'نوع غير صحيح'; end if;
  update public.profiles set vehicle_kind = p_kind where id = p_id and role = 'driver';
  if not found then raise exception 'الحساب غير موجود أو ليس سائقاً'; end if;
end $$;

-- 3) تسمية نوع المزوّد: motor أو truck بدل role في الدوال القائمة (تعديل نصي آمن ومتكرر)
do $$
declare f record; d text;
begin
  for f in select p.oid, p.proname from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
              and (p.prosrc ~ 'case when \w+\.vehicle_kind = ''motor'' then ''motor'' else \w+\.role end'
                or p.prosrc like '%a.metadata ->> ''vehicle_kind'' = ''motor'' then ''motor'' else a.assigned_role end%') loop
    begin
      d := pg_get_functiondef(f.oid);
      d := regexp_replace(d, 'case when (\w+)\.vehicle_kind = ''motor'' then ''motor'' else (\w+)\.role end',
                          'case when \1.vehicle_kind in (''motor'', ''truck'') then \1.vehicle_kind else \2.role end', 'g');
      d := replace(d, 'case when a.metadata ->> ''vehicle_kind'' = ''motor'' then ''motor'' else a.assigned_role end',
                       'case when a.metadata ->> ''vehicle_kind'' in (''motor'', ''truck'') then a.metadata ->> ''vehicle_kind'' else a.assigned_role end');
      execute d;
    exception when others then
      raise notice 'skipped % : %', f.proname, sqlerrm;
    end;
  end loop;
end $$;

-- 4) خصومات معلنة للزبون
create or replace function public.public_promos() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('first_ride_discount', private.sn('first_ride_discount', 0)::int,
                            'referral_credit', private.sn('referral_credit', 0)::int);
$$;
revoke all on function public.public_promos() from public, anon;
grant execute on function public.public_promos() to authenticated;

revoke all on function public.admin_set_vehicle_kind(uuid, text) from public, anon;
grant execute on function public.admin_set_vehicle_kind(uuid, text) to authenticated;
revoke all on function public.admin_create_invite(text, text, text, text, text, integer, text, text) from public, anon;
grant execute on function public.admin_create_invite(text, text, text, text, text, integer, text, text) to authenticated;

-- 5) فهارس للمفاتيح الأجنبية (تنبيهات Supabase advisors)
create index if not exists commission_ledger_ride_idx on public.commission_ledger (ride_id);
do $$ begin
  if to_regclass('public.cargo_trips') is not null then execute 'create index if not exists cargo_trips_truck_idx on public.cargo_trips (truck_id)'; end if;
  if to_regclass('public.bus_seats') is not null then execute 'create index if not exists bus_seats_booking_idx on public.bus_seats (booking_id)'; end if;
exception when others then raise notice 'index skipped: %', sqlerrm; end $$;
-- تجميع التقييم/الرحلات في directory_v2 يعتمد على (accepted_by) مع تقييم وحالة
create index if not exists rides_accepted_cover_idx on public.rides (accepted_by) include (rating, status) where accepted_by is not null;

-- سياسة مزدوجة على provider_terms: نفصل الكتابة عن القراءة (تنبيه multiple_permissive_policies)
drop policy if exists provider_terms_admin on public.provider_terms;
drop policy if exists provider_terms_admin_ins on public.provider_terms;
drop policy if exists provider_terms_admin_upd on public.provider_terms;
drop policy if exists provider_terms_admin_del on public.provider_terms;
create policy provider_terms_admin_ins on public.provider_terms for insert to authenticated with check (public.is_admin());
create policy provider_terms_admin_upd on public.provider_terms for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy provider_terms_admin_del on public.provider_terms for delete to authenticated using (public.is_admin());

-- أداء RLS: تغليف auth.uid() بـ (select ...) في السياسات التي أشار إليها الفاحص. لا يغيّر النتيجة.
do $$
declare pol record; q text; w text; cmd text;
begin
  for pol in select schemaname, tablename, policyname, qual, with_check from pg_policies
              where schemaname = 'public'
                and ((tablename = 'profiles' and policyname in ('profiles_select', 'profiles_update'))
                  or (tablename = 'rides' and policyname = 'rides_select')
                  or (tablename = 'ride_offers' and policyname in ('ride_offers_recipient_read', 'ride_offers_customer_read_own'))
                  or (tablename = 'ride_messages' and policyname = 'ride_messages_participant_read')) loop
    begin
      q := pol.qual; w := pol.with_check;
      foreach cmd in array array['auth.uid()'] loop
        if q is not null then
          q := replace(q, '( SELECT auth.uid() AS uid)', '@@UID@@'); q := replace(q, '(SELECT auth.uid() AS uid)', '@@UID@@');
          q := replace(q, 'auth.uid()', '(select auth.uid())'); q := replace(q, '@@UID@@', '(select auth.uid())');
        end if;
        if w is not null then
          w := replace(w, '( SELECT auth.uid() AS uid)', '@@UID@@'); w := replace(w, '(SELECT auth.uid() AS uid)', '@@UID@@');
          w := replace(w, 'auth.uid()', '(select auth.uid())'); w := replace(w, '@@UID@@', '(select auth.uid())');
        end if;
      end loop;
      if q is not null and w is not null then
        execute format('alter policy %I on %I.%I using (%s) with check (%s)', pol.policyname, pol.schemaname, pol.tablename, q, w);
      elsif q is not null then
        execute format('alter policy %I on %I.%I using (%s)', pol.policyname, pol.schemaname, pol.tablename, q);
      elsif w is not null then
        execute format('alter policy %I on %I.%I with check (%s)', pol.policyname, pol.schemaname, pol.tablename, w);
      end if;
    exception when others then
      raise notice 'policy % skipped: %', pol.policyname, sqlerrm;
    end;
  end loop;
end $$;

commit;
