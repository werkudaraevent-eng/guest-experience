-- Pilihan peserta yang bisa diatur sesudah dibuat (diminta pemilik 27 Des 2026, untuk olahraga pagi):
-- kuota tiap pilihan, total tempat, aktif atau nonaktif, dan pilihan untuk semua peserta tanpa harus
-- mengirim pengumuman dulu. Pilihan yang sudah ada tetap berjalan seperti sebelumnya, dan aplikasi
-- tetap berjalan sebelum berkas ini dijalankan. Aman dijalankan ulang.
--   1. mw_choices.audience: 'penerima' (seperti semula: hanya yang menerima pengumumannya) atau
--      'peserta' (semua anggota kelompok; tidak perlu catatan penerima, jadi tanpa notifikasi).
--   2. mw_choices.active: nonaktif = tidak terlihat dan tidak bisa dijawab.
--   3. mw_choices.capacity: total orang yang bisa memilih (kosong = tanpa total).
--   4. mw_choice_answer: juga menjaga ketiganya. Untuk 'peserta', siapa yang boleh menjawab diperiksa
--      server aplikasi (hanya service_role yang bisa memanggil fungsi ini).
--   5. mw_choice_edit: menyimpan kuota, total, dan jam tutup sekaligus, di bawah kunci yang sama
--      dengan jawaban, jadi kuota tidak pernah turun di bawah yang sudah memilih.
-- Galat mw_choice_edit: CHOICE_GONE, CHOICE_COUNT (2 sampai 12 pilihan), CHOICE_OPTION (id milik pilihan
-- lain), CHOICE_USED (dihapus padahal sudah dipilih), CHOICE_LOW (kuota di bawah yang memilih),
-- CHOICE_TOTAL_LOW. Detail CHOICE_USED dan CHOICE_LOW: id pilihannya.
begin;

alter table public.mw_choices add column if not exists audience text not null default 'penerima' check (audience in ('penerima', 'peserta'));
alter table public.mw_choices add column if not exists active boolean not null default true;
alter table public.mw_choices add column if not exists capacity integer check (capacity is null or capacity between 1 and 999);

create or replace function public.mw_choice_answer(p_announcement uuid, p_employee uuid, p_options uuid[])
returns timestamptz
language plpgsql set search_path = '' as $$
declare
  c public.mw_choices%rowtype;
  picked uuid[];
  o record;
  taken integer;
  saved timestamptz := now();
begin
  if p_announcement is null or p_employee is null then raise exception 'CHOICE_GONE'; end if;
  select * into c from public.mw_choices where announcement_id = p_announcement for update;
  if not found or not c.active then raise exception 'CHOICE_GONE'; end if;
  if c.audience = 'penerima' and not exists (
    select 1 from public.pw_notification_receipts where announcement_id = p_announcement and employee_id = p_employee
  ) then
    raise exception 'CHOICE_GONE';
  end if;
  if c.closed_at is not null or now() >= c.closes_at then raise exception 'CHOICE_CLOSED'; end if;
  picked := array(select distinct x from unnest(coalesce(p_options, '{}'::uuid[])) as x where x is not null);
  if cardinality(picked) < 1 or cardinality(picked) > c.max_picks or (c.mode = 'satu' and cardinality(picked) <> 1) then
    raise exception 'CHOICE_COUNT';
  end if;
  if (select count(*) from public.mw_choice_options where announcement_id = p_announcement and id = any (picked)) <> cardinality(picked) then
    raise exception 'CHOICE_OPTION';
  end if;
  if c.capacity is not null then
    select count(distinct employee_id) into taken from public.mw_choice_answers where announcement_id = p_announcement and employee_id <> p_employee;
    if taken >= c.capacity then raise exception 'CHOICE_TOTAL'; end if;
  end if;
  for o in
    select id, stock from public.mw_choice_options
    where announcement_id = p_announcement and id = any (picked) and stock is not null
    order by id for update
  loop
    select count(*) into taken from public.mw_choice_answers where option_id = o.id and employee_id <> p_employee;
    if taken >= o.stock then raise exception 'CHOICE_FULL' using detail = o.id::text; end if;
  end loop;
  delete from public.mw_choice_answers where announcement_id = p_announcement and employee_id = p_employee;
  insert into public.mw_choice_answers (announcement_id, option_id, employee_id, created_at)
    select p_announcement, x, p_employee, saved from unnest(picked) as x;
  return saved;
end;
$$;

/* p_options: [{"id": uuid atau null, "label": "...", "detail": "...", "stock": angka atau null}, ...], menurut urutan tampil. */
create or replace function public.mw_choice_edit(p_announcement uuid, p_capacity integer, p_closes timestamptz, p_options jsonb)
returns void
language plpgsql set search_path = '' as $$
declare
  o record;
  kept uuid[];
  taken integer;
  total integer := jsonb_array_length(coalesce(p_options, '[]'::jsonb));
begin
  perform 1 from public.mw_choices where announcement_id = p_announcement for update;
  if not found then raise exception 'CHOICE_GONE'; end if;
  if total < 2 or total > 12 then raise exception 'CHOICE_COUNT'; end if;

  kept := array(select (x ->> 'id')::uuid from jsonb_array_elements(p_options) as x where nullif(x ->> 'id', '') is not null);
  if cardinality(kept) <> (select count(*) from public.mw_choice_options where announcement_id = p_announcement and id = any (kept)) then
    raise exception 'CHOICE_OPTION';
  end if;

  for o in
    select m.id, m.id = any (kept) as stays,
      (select (x ->> 'stock')::integer from jsonb_array_elements(p_options) as x where x ->> 'id' = m.id::text) as stock
    from public.mw_choice_options m where m.announcement_id = p_announcement order by m.id
  loop
    select count(*) into taken from public.mw_choice_answers where option_id = o.id;
    if not o.stays and taken > 0 then raise exception 'CHOICE_USED' using detail = o.id::text; end if;
    if o.stays and o.stock < taken then raise exception 'CHOICE_LOW' using detail = o.id::text; end if;
  end loop;
  if p_capacity is not null then
    select count(distinct employee_id) into taken from public.mw_choice_answers where announcement_id = p_announcement;
    if taken > p_capacity then raise exception 'CHOICE_TOTAL_LOW'; end if;
  end if;

  delete from public.mw_choice_options where announcement_id = p_announcement and id <> all (kept);
  -- Nama sementara dulu, supaya dua pilihan boleh bertukar nama dalam satu kali simpan.
  update public.mw_choice_options set label = id::text where announcement_id = p_announcement;
  for o in
    select nullif(x.value ->> 'id', '')::uuid as id, btrim(x.value ->> 'label') as label, coalesce(btrim(x.value ->> 'detail'), '') as detail,
      (x.value ->> 'stock')::integer as stock, (x.ordinality - 1)::integer as sort
    from jsonb_array_elements(p_options) with ordinality as x
  loop
    if o.id is null then
      insert into public.mw_choice_options (announcement_id, label, detail, stock, sort) values (p_announcement, o.label, o.detail, o.stock, o.sort);
    else
      update public.mw_choice_options set label = o.label, detail = o.detail, stock = o.stock, sort = o.sort where id = o.id;
    end if;
  end loop;
  update public.mw_choices set capacity = p_capacity, closes_at = p_closes, max_picks = least(max_picks, total) where announcement_id = p_announcement;
end;
$$;

revoke all on function public.mw_choice_answer(uuid, uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.mw_choice_answer(uuid, uuid, uuid[]) to service_role;
revoke all on function public.mw_choice_edit(uuid, integer, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.mw_choice_edit(uuid, integer, timestamptz, jsonb) to service_role;

commit;

-- Kolom dan fungsi baru langsung dikenali API.
notify pgrst, 'reload schema';
