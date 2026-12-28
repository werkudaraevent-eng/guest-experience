-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026: BNS DOSE Experience (was Night Bingo) and The Time Bank Race (was Wahana Jatim Park 1), owner's decision 28 Dec 2026.
--   mw_bingo_cells.place_name, about, image_key   where a mission is played, one sentence about it, and its photo.
--   mw_wahana_rides.about                         what the ride is, in one sentence.
--   mw_karaoke_state.second_scored                the second Karaoke round is judged too; off, that round is for fun (owner, 28 Dec 2026).
-- Content: three missions and one ride are replaced (same square or ride, points and kind), the places are filled in,
-- the two sessions in the rundown and the rules page take the new names, and the six Karaoke turns move from 20.40 every
-- 8 minutes to 20.20 every 4, as in the owner's rundown (the session is now 20.00 to 22.00). Every change looks for the old text first,
-- so running it again, or after an edit in Admin, overwrites nothing. A mission or ride that already has photos is not replaced.
-- Photos are not in here: Admin, Game, or the panitia's upload.
-- Order against the deploy: run it right before the release. The version running until then opens the BNS game from its old
-- session title only, so between this and the release that session has no "Buka game". The new version also works without it.
-- ROLLBACK (by hand): give the four titles, the two sessions and the rules page their old text back in Admin;
--   the Karaoke times are set in Admin, Game, or in the control room;
--   alter table public.mw_bingo_cells drop column place_name, drop column about, drop column image_key;
--   alter table public.mw_karaoke_state drop column second_scored;
--   alter table public.mw_wahana_rides drop column about;
begin;

alter table public.mw_bingo_cells
  add column if not exists place_name text check (char_length(place_name) <= 80),
  add column if not exists about text check (char_length(about) <= 200),
  add column if not exists image_key text;
alter table public.mw_wahana_rides
  add column if not exists about text check (char_length(about) <= 200);
alter table public.mw_karaoke_state
  add column if not exists second_scored boolean not null default false;

update public.mw_bingo_cells c set title = v.title, description = v.description
from (values
  ('Sharpshooter', 'Berburu Hantu', 'Naik kereta Berburu Hantu sampai selesai. Foto tim di depan pintu masuknya.'),
  ('Go-Kart Drift', 'Rodeo', '2 perwakilan tim naik Rodeo bergantian dan bertahan selama mungkin (berat maks. 65 kg). Foto salah satunya saat masih di atas banteng.'),
  ('Bumper Collision', 'Mega Disco', 'Minimal 4 anggota naik Mega Disco di sesi yang sama. Foto tim di dekat wahana sebelum atau sesudah naik.')
) as v(old_title, title, description)
where c.title = v.old_title
  and not exists (select 1 from public.mw_bingo_submissions s where s.cell_id = c.id);

update public.mw_wahana_rides r set name = 'Scream Tower'
where r.name = 'Froggy'
  and not exists (select 1 from public.mw_wahana_submissions s where s.ride_id = r.id);

update public.mw_bingo_cells c set place_name = v.place_name, about = v.about
from (values
  ('Sky Conqueror', 'Sepeda Udara', 'Mengayuh sepeda di rel setinggi 10 meter.'),
  ('Lampion Check', 'Lampion Garden', 'Jalan-jalan dan berfoto di antara lampion.'),
  ('Maze Escape', 'Rumah Kaca atau Maze of Horror', 'Cari jalan keluar di antara cermin, atau dari labirin seram.'),
  ('Speed & Gravity', 'Drop N’ Twist atau Megamix', 'Jatuh sambil berputar dari puncak menara, atau diputar dari tiga arah.'),
  ('Trick Eye', 'Trick Art Gallery', 'Berpose di depan lukisan 3D supaya fotonya terlihat nyata.'),
  ('Berburu Hantu', 'Berburu Hantu (Ghost Hunter)', 'Naik kereta melewati lorong gelap sambil menembak target hantu.'),
  ('Mega Disco', 'Mega Disco', 'Cakram besar yang berputar di lintasan melengkung, diiringi musik.'),
  ('Rodeo', 'Rodeo', 'Bertahan selama mungkin di atas banteng mekanis.'),
  ('Night Fountain', 'Air Mancur', 'Pancuran air yang menari mengikuti lagu.'),
  ('4D Cinema', 'Cinema 4D atau Gravitron', 'Menonton film 3D dengan efek khusus, atau berputar cepat menempel di dinding.'),
  ('Sync Jump', 'Gerbang BNS', 'Gerbang topeng yang menyala.')
) as v(title, place_name, about)
where c.title = v.title and c.place_name is null and c.about is null;

update public.mw_wahana_rides r set about = v.about
from (values
  ('Gyroscope', 'Berputar 360 derajat di dalam cincin.'),
  ('Flying Tornado', 'Formasi putarannya berubah setiap detik.'),
  ('Superman Coaster', 'Liukan tajam dan lintasan memutar.'),
  ('Himalaya Coaster', 'Menanjak ke puncak gunung, menembus perutnya, lalu meluncur keluar dari gua.'),
  ('Gold Mining Coaster', 'Keretanya berputar dan arahnya sulit ditebak.'),
  ('Enterprise Ride', 'Berputar sampai 50 km per jam.'),
  ('Sky Swinger', 'Berayun berdua di ketinggian lebih dari 15 meter.'),
  ('Dragon Coaster', 'Kereta naga dua putaran, sekali jalan 8 orang.'),
  ('Scream Tower', 'Naik ke puncak menara, lalu siap-siap berteriak.'),
  ('Sky Ride', 'Keliling taman dari atas dengan pemandangan gunung.'),
  ('Science Center', 'Mencoba alat peraga fisika, kimia, dan biologi.'),
  ('Galeri Etnik', 'Alat musik, pakaian, dan rumah adat Nusantara.'),
  ('Rumah Adat Madura', 'Simbol dan artefak budaya Madura.'),
  ('Indonesia Heritage Museum', 'Koleksi topeng, senjata tradisional, dan benda antik.')
) as v(name, about)
where r.name = v.name and r.about is null;

update public.mw_sessions set title = 'BNS DOSE Experience' where title = 'Night Bingo di BNS';
update public.mw_sessions set title = 'Team Building: The Time Bank Race' where title = 'Team Building: The Time-Bank Race';

-- Only while all six turns still have the old times and nobody has voted.
update public.mw_karaoke_battles b set scheduled_time = v.new_time
from (values ('20.40', '20.20'), ('20.48', '20.24'), ('20.56', '20.28'), ('21.04', '20.32'), ('21.12', '20.36'), ('21.20', '20.40')) as v(old_time, new_time)
where b.scheduled_time = v.old_time
  and not exists (select 1 from public.mw_karaoke_votes)
  and (select string_agg(x.scheduled_time, ' ' order by x.scheduled_time) from public.mw_karaoke_battles x) = '20.40 20.48 20.56 21.04 21.12 21.20';

update public.mw_guides
set body = replace(replace(replace(body,
  'Night Bingo di Batu Night Spectacular:', 'BNS DOSE Experience di Batu Night Spectacular:'),
  'Wahana Jatim Park 1: pilih wahana,', 'The Time Bank Race di Jatim Park 1: ambil slot selama sesi berjalan, pilih wahana,'),
  'Penonton menilai 1 sampai 5 dan tidak menilai kelompoknya sendiri, ditambah nilai juri BoD.',
  'Semua menilai 4 kriteria dari 1 sampai 100, kecuali kelompoknya sendiri.')
where slug = 'aturan-game'
  and (body like '%Night Bingo di Batu Night Spectacular:%' or body like '%Wahana Jatim Park 1: pilih wahana,%'
    or body like '%Penonton menilai 1 sampai 5 dan tidak menilai kelompoknya sendiri%');

commit;

notify pgrst, 'reload schema';
