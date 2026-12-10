"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Eraser, ExternalLink, FlaskConical, Lock, Megaphone, Plus, RotateCcw, Search, Shuffle, Trash2, UserRound, X } from "lucide-react";
import { Notice } from "@/components/ui";
import { ConsoleButton, ConsoleButtonLink, PageHeader, type Crumb } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { Sheet } from "@/components/admin/shared/Sheet";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import { Cookie } from "@/components/pra-wam/tree/Cookie";
import { MAX_SPOTS, PLATES, quotaOf, quotaProblems, SITE_NAME, siteOf, splitEvenly, spotId, type Site, type Spot, type TreeSetup } from "@/lib/pra-wam/tree-lighting";
import { praWamTreeApi, praWamTreeTvPath, UP_ADMIN, upWallPath, wamAdminPath } from "@/lib/routes";
import type { TreeAdminState } from "@/lib/server/pra-wam/tree-lighting";
import type { SessionSongs } from "@/lib/pra-wam/session-songs";
import { TreeSongs } from "./TreeSongs";
import { TreeGroups } from "./TreeGroups";
import type { SessionGroups } from "@/lib/pra-wam/session-groups";
import css from "./tree-admin.module.css";

type Message = { tone: "success" | "error"; text: string } | null;
type Draft = Pick<TreeSetup, "sessionIds" | "spots" | "rules" | "guide">;
const when = (iso: string | null) => iso ? new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso)) : "Belum ada jam";
const draftOf = (setup: TreeSetup): Draft => ({ sessionIds: setup.sessionIds, spots: setup.spots, rules: setup.rules, guide: setup.guide });
/** One point a line in the box; blank lines (and spaces around a point) go when saving. */
const lines = (text: string) => text.split("\n");
const cleaned = (draft: Draft): Draft => ({ ...draft, guide: { dos: draft.guide.dos.map(item => item.trim()).filter(Boolean), donts: draft.guide.donts.map(item => item.trim()).filter(Boolean) } });
const CATEGORY_LABEL: Record<string, string> = { dw: "DW", intern: "Intern", karyawan: "Karyawan", ga: "GA" };

/**
 * Admin Pra WAM → Christmas Tree Lighting (3 Des 2026). Pengaturan: the sessions whose card opens the
 * wheel, the decoration spots (2 to 9; each gets a symbol of the wheel), and who is left out (categories and business units; DW and TEE to begin with). Kelompok:
 * Acak kelompok (again replaces the groups); participants spin (each spin is recorded, the table
 * counts them); the TV shows the person at once, in their symbol's card, and their phone their group (4 Des 2026: live).
 * The names of the spots open only with "Selesai memutar". "Tampilkan jumlah di TV" puts
 * "6 dari 10 sudah memutar" on the TV as well. The TV address is /tv/{address}/treelight.
 * Demo (button at the top): choose people first, then only they are drawn (nobody else sees the
 * wheel or the card); what was there before is kept aside and Kembalikan puts it all back.
 * Kosongkan hasil: the draw, the spins and the announcement go, the setup stays.
 */
export function PraWamTree({ initial, crumbs = [], title = "Christmas Tree Lighting", tvSrc = praWamTreeTvPath, songs, groups }: { initial: TreeAdminState; crumbs?: readonly Crumb[]; title?: string; tvSrc?: string; songs?: SessionSongs; groups?: SessionGroups }) {
  const [state, setState] = useState(initial);
  const [draft, setDraft] = useState<Draft>(draftOf(initial.setup));
  const [tab, setTab] = useState<"pengaturan" | "kelompok" | "lirik" | "kelompok-sesi">(groups ? "kelompok-sesi" : "pengaturan");
  const [groupsNow, setGroupsNow] = useState(groups);
  const [songsNow, setSongsNow] = useState(songs);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [confirm, confirmDialog] = useConfirm();
  const changed = JSON.stringify(cleaned(draft)) !== JSON.stringify(draftOf(state.setup));
  const locked = !state.migrated || busy;
  const drawn = !!state.drawnAt;
  const [demoIds, setDemoIds] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [who, setWho] = useState("");
  const names = useMemo(() => new Map(state.people.map(person => [person.id, person.name])), [state.people]);
  const [baliWho, setBaliWho] = useState("");
  const staffNames = useMemo(() => new Map(state.staff.map(person => [person.id, person.name])), [state.staff]);
  const foundStaff = useMemo(() => {
    const words = baliWho.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? state.staff.filter(person => !draft.rules.baliIds.includes(person.id) && words.every(word => person.name.toLowerCase().includes(word))).slice(0, 6) : [];
  }, [baliWho, state.staff, draft.rules.baliIds]);
  const baliSpots = draft.spots.filter(spot => siteOf(spot) === "bali").length;
  const foundPeople = useMemo(() => {
    const words = who.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? state.people.filter(person => !demoIds.includes(person.id) && words.every(word => person.name.toLowerCase().includes(word))).slice(0, 6) : [];
  }, [who, state.people, demoIds]);
  const found = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? state.sessions.filter(item => !draft.sessionIds.includes(item.id) && words.every(word => item.title.toLowerCase().includes(word))).slice(0, 8) : [];
  }, [query, state.sessions, draft.sessionIds]);

  const update = (change: (current: Draft) => Draft) => { setDraft(current => change(current)); setMessage(null); };
  const setSpot = (index: number, patch: Partial<Spot>) => update(current => ({ ...current, spots: current.spots.map((spot, at) => at === index ? { ...spot, ...patch } : spot) }));
  // Each office's spots against the people taking part there (saved rules; the server checks again on Simpan).
  const totals: Record<Site, number> = { jogja: state.pool.total, bali: state.bali.total };
  const problems = quotaProblems(draft.spots, totals);
  const spread = (site: Site) => update(current => {
    const at = current.spots.flatMap((spot, index) => siteOf(spot) === site ? [index] : []);
    const sizes = splitEvenly(totals[site], at.length);
    return { ...current, spots: current.spots.map((spot, index) => at.includes(index) ? { ...spot, capacity: sizes[at.indexOf(index)] } : spot) };
  });
  const addSpot = (site: Site) => update(current => ({ ...current, spots: [...current.spots, { id: spotId(`lokasi ${current.spots.length + 1}`, current.spots.map(spot => spot.id)), name: "", capacity: Math.max(1, Math.min(10, quotaOf(current.spots, site, totals[site]).left)), ...(site === "bali" ? { site } : {}) }] }));
  const toggle = (list: string[], value: string) => list.includes(value) ? list.filter(item => item !== value) : [...list, value];

  async function send(init: { method: string; body: unknown }) {
    setBusy(true); setMessage(null);
    try {
      const result = await adminRequest<TreeAdminState>(praWamTreeApi, { method: init.method, body: JSON.stringify(init.body) });
      if (result.data) { setState(result.data); setDraft(draftOf(result.data.setup)); }
      setMessage({ tone: "success", text: result.message });
    } catch (problem) { setMessage({ tone: "error", text: errorMessage(problem) }); }
    finally { setBusy(false); }
  }
  async function draw() {
    if (changed) { setMessage({ tone: "error", text: "Simpan pengaturan dulu sebelum mengacak." }); return; }
    if (drawn && !(await confirm({ title: "Acak ulang kelompok?", body: "Kelompok yang sekarang diganti, dan lokasi ditutup lagi. Peserta yang sudah memutar roda akan mendapat simbol baru.", confirmLabel: "Acak ulang" }))) return;
    await send({ method: "POST", body: { action: "acak" } });
  }
  async function startDemo() {
    if (changed) { setMessage({ tone: "error", text: "Simpan pengaturan dulu sebelum demo." }); setPicking(false); return; }
    setPicking(false);
    await send({ method: "POST", body: { action: "demo", ids: demoIds } });
    setTab("kelompok");
  }
  async function endDemo() {
    if (!(await confirm({ title: "Kembalikan seperti sebelum demo?", body: "Hasil demo dan putaran roda demo dihapus. Hasil acak, pengumuman, dan pengaturan kembali seperti sebelum demo dimulai.", confirmLabel: "Kembalikan" }))) return;
    await send({ method: "POST", body: { action: "kembalikan" } });
    setDemoIds([]);
  }
  async function empty() {
    if (!(await confirm({ title: "Kosongkan hasil?", body: "Hasil acak, semua putaran roda, dan pengumuman dihapus. Lokasi, sesi, dan peserta tetap. Tidak ada yang melihat roda sampai diacak lagi.", confirmLabel: "Kosongkan" }))) return;
    await send({ method: "POST", body: { action: "kosongkan" } });
  }
  async function reveal(open: boolean) {
    if (open && !(await confirm({ title: "Selesai memutar?", body: "Nama tempat dekorasi dibuka di TV dan di HP semua peserta. Peserta yang belum memutar ikut melihat teman sekelompoknya.", confirmLabel: "Selesai memutar" }))) return;
    await send({ method: "POST", body: { action: open ? "buka" : "tutup" } });
  }

  // During the event the spins come in: the table follows every few seconds.
  const watching = tab === "kelompok" && drawn;
  useEffect(() => {
    if (!watching) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      adminRequest<TreeAdminState>(praWamTreeApi).then(result => { if (result.data) setState(result.data); }).catch(() => undefined);
    }, 8000);
    return () => window.clearInterval(id);
  }, [watching]);
  const spunTotal = state.stats.reduce((sum, item) => sum + item.spun, 0), drawnTotal = state.stats.reduce((sum, item) => sum + item.size, 0);

  return <div className="stack">
    <PageHeader crumbs={crumbs} title={title}
      subtitle="Roda simbol Natal untuk membagi kelompok dekorasi. Cowok dan cewek dibagi rata di tiap lokasi."
      actions={<>
        <ConsoleButtonLink href={tvSrc} target="_blank" rel="noopener" icon={<ExternalLink size={18} aria-hidden />}>Buka layar TV<span className="sr-only"> (tab baru)</span></ConsoleButtonLink>
        {/* Wishing Corner (10 Dec 2026): the CTL album lives in Unggah foto (/up/ctl); its wall and settings from here. */}
        <ConsoleButtonLink href={upWallPath("ctl")} target="_blank" rel="noopener" icon={<ExternalLink size={18} aria-hidden />}>Wishing Wall<span className="sr-only"> (tab baru)</span></ConsoleButtonLink>
        <ConsoleButtonLink href={UP_ADMIN}>Wishing Corner</ConsoleButtonLink>
        {state.demo
          ? <ConsoleButton variant="primary" icon={<RotateCcw size={18} aria-hidden />} disabled={locked} onClick={() => { void endDemo(); }}>Kembalikan</ConsoleButton>
          : <ConsoleButton icon={<FlaskConical size={18} aria-hidden />} disabled={locked || state.setup.spots.length < 2} onClick={() => setPicking(true)}>Demo</ConsoleButton>}
        {tab === "pengaturan" && <ConsoleButton variant="primary" disabled={locked || !changed || !!state.demo || problems.length > 0} onClick={() => { void send({ method: "PUT", body: cleaned(draft) }); }}>{busy ? "Menyimpan…" : "Simpan"}</ConsoleButton>}
      </>} />
    {state.demo && <Notice tone="info"><strong>Demo sedang berjalan</strong> sejak {when(state.demo.startedAt)} WIB, untuk {state.demo.names.join(", ") || "orang yang dipilih"}. Peserta lain tidak melihat roda atau kartu sesinya. Selesai demo, tekan Kembalikan: semuanya kembali seperti sebelum demo.</Notice>}
    {!state.migrated && <Notice tone="warning">Christmas Tree Lighting menunggu tabel pw_settings (migrasi 202611120001).</Notice>}
    {state.stale && <Notice tone="warning">Ada lokasi yang dihapus setelah diacak. Acak ulang supaya semua orang punya lokasi.</Notice>}
    <div aria-live="polite">{message && <Notice tone={message.tone} role={message.tone === "error" ? "alert" : "status"}>{message.text}</Notice>}</div>
    {changed && !message && <p className={css.unsaved}>Ada perubahan yang belum disimpan.</p>}

    <div className={css.tabs} role="tablist" aria-label="Bagian">
      <button type="button" role="tab" aria-selected={tab === "pengaturan"} onClick={() => setTab("pengaturan")}>Pengaturan</button>
      <button type="button" role="tab" aria-selected={tab === "kelompok"} onClick={() => setTab("kelompok")}>Kelompok <span>{state.demo ? "demo" : drawn ? (state.setup.revealed ? "diumumkan" : "diacak") : "belum"}</span></button>
      {groupsNow && <button type="button" role="tab" aria-selected={tab === "kelompok-sesi"} onClick={() => setTab("kelompok-sesi")}>Kelompok sesi <span>{groupsNow.announced ? "diumumkan" : `${groupsNow.groups.length}`}</span></button>}
      {songsNow && <button type="button" role="tab" aria-selected={tab === "lirik"} onClick={() => setTab("lirik")}>Lirik lagu <span>{songsNow.songs.length}</span></button>}
    </div>

    {/* Lirik lagu (10 Dec 2026): its own Simpan, so it never waits for the setup above. */}
    {/* Both editors stay mounted, hidden on the other tabs, so a draft or a save is never lost by switching tabs. */}
    {groups && <div hidden={tab !== "kelompok-sesi"}><TreeGroups initial={groups} sessions={state.sessions} people={state.staff} onSaved={setGroupsNow} /></div>}
    {songs && <div hidden={tab !== "lirik"}><TreeSongs initial={songs} sessions={state.sessions} onSaved={setSongsNow} /></div>}

    {tab === "pengaturan" && <fieldset className={`${css.grid} ${css.plain}`} disabled={!!state.demo}>
      <section className={css.panel} aria-labelledby="pohon-lokasi">
        <h2 id="pohon-lokasi" className={css.h}>Lokasi dekorasi <span className={css.count}>{draft.spots.length}/{MAX_SPOTS}</span></h2>
        <p className={css.hint}>Tiap lokasi dapat satu simbol di roda. Kapasitas boleh kurang dari jumlah peserta (sisanya ikut dibagi sesuai kapasitas), tapi tidak boleh lebih. Orang Kantor Bali hanya diacak ke lokasi Bali.</p>
        {(["jogja", "bali"] as Site[]).map(site => {
          const group = draft.spots.map((spot, index) => ({ spot, index })).filter(({ spot }) => siteOf(spot) === site);
          const quota = quotaOf(draft.spots, site, totals[site]);
          return <div key={site} className={css.group} aria-label={`Lokasi ${SITE_NAME[site]}`} role="group">
            <div className={css.groupHead}>
              <h3 className={css.groupTitle}>{SITE_NAME[site]} <span>{totals[site]} peserta</span></h3>
              <ConsoleButton disabled={locked || !group.length || !totals[site]} onClick={() => spread(site)}>Bagi rata</ConsoleButton>
            </div>
            <p className={`${css.quota} ${quota.left < 0 ? css.over : ""}`} role={quota.left < 0 ? "alert" : undefined}>
              {!totals[site] ? "Belum ada peserta di kantor ini."
                : quota.left < 0 ? `Kapasitas ${quota.used} melebihi ${totals[site]} peserta. Kurangi ${-quota.left}.`
                : `Kapasitas terpakai ${quota.used} dari ${totals[site]}, sisa ${quota.left}.`}
            </p>
            {group.length > 0 && <>
              <div className={css.spotHead} aria-hidden><span /><span>Nama lokasi</span><span>Kapasitas</span><span /></div>
              <ul className={css.spots}>{group.map(({ spot, index }) => <li key={spot.id}>
                <span className={css.symbol} style={{ background: PLATES[index].color, color: PLATES[index].ink, ["--cut" as string]: PLATES[index].color }} title={PLATES[index].name}><Cookie kind={PLATES[index].cookie} size={30} /></span>
                <label className={css.field}><span className={css.mobileLabel}>Nama lokasi</span><input className="input" value={spot.name} placeholder="Nama lokasi" aria-label={`Nama lokasi, simbol ${PLATES[index].name}`} disabled={locked} onChange={event => setSpot(index, { name: event.target.value })} /></label>
                <label className={css.small}><span className={css.mobileLabel}>Kapasitas</span><input className="input" type="number" min={1} max={200} value={spot.capacity || ""} aria-label={`Kapasitas ${spot.name || "lokasi"}`} disabled={locked} onChange={event => setSpot(index, { capacity: Math.max(0, Math.round(Number(event.target.value) || 0)) })} /></label>
                <button type="button" className={css.trash} disabled={locked} aria-label={`Hapus ${spot.name || "lokasi"}`} title="Hapus lokasi" onClick={() => update(current => ({ ...current, spots: current.spots.filter((_, at) => at !== index) }))}><Trash2 size={18} aria-hidden /></button>
              </li>)}</ul>
            </>}
            <button type="button" className={css.add} disabled={locked || draft.spots.length >= MAX_SPOTS} onClick={() => addSpot(site)}><Plus aria-hidden />Tambah lokasi {SITE_NAME[site]}</button>
          </div>;
        })}
      </section>

      <div className="stack">
        <section className={css.panel} aria-labelledby="pohon-sesi">
          <h2 id="pohon-sesi" className={css.h}>Sesi</h2>
          <p className={css.hint}>Kartu sesi ini di Beranda dan Agenda membuka halaman roda untuk peserta yang ikut diacak.</p>
          {draft.sessionIds.length > 0 && <ul className={css.list}>{draft.sessionIds.map(id => {
            const session = state.sessions.find(item => item.id === id);
            return <li key={id}><CalendarDays aria-hidden /><span><strong>{session?.title ?? "Sesi tidak ditemukan"}</strong><small>{session ? when(session.startsAt) : "Mungkin sudah dihapus"}</small></span>
              <ConsoleButton className={css.danger} disabled={locked} onClick={() => update(current => ({ ...current, sessionIds: current.sessionIds.filter(item => item !== id) }))}>Lepas</ConsoleButton></li>;
          })}</ul>}
          <label className={css.search}><span className="sr-only">Cari sesi</span><Search aria-hidden />
            <input className="input" type="search" value={query} placeholder="Cari judul sesi" disabled={locked || draft.sessionIds.length >= 5} onChange={event => setQuery(event.target.value)} /></label>
          {found.length > 0 && <ul className={css.list}>{found.map(item => <li key={item.id}>
            <button type="button" className={css.pick} disabled={locked} onClick={() => { update(current => ({ ...current, sessionIds: [...current.sessionIds, item.id] })); setQuery(""); }}>
              <CalendarDays aria-hidden /><span><strong>{item.title}</strong><small>{when(item.startsAt)}{item.status === "draf" ? " · draf" : ""}</small></span><em>Pilih</em>
            </button></li>)}</ul>}
        </section>

        <section className={css.panel} aria-labelledby="pohon-guide">
          <h2 id="pohon-guide" className={css.h}>Do &amp; don&apos;t</h2>
          <p className={css.hint}>Tampil di HP peserta setelah lokasi dibuka, di bawah nama lokasinya. Satu poin per baris, paling banyak 8 poin dan 140 huruf per poin. Kosongkan kotaknya untuk menyembunyikan bagian itu.</p>
          <label className={css.field}><span>Do (yang dilakukan)</span>
            <textarea className="textarea" rows={6} value={draft.guide.dos.join("\n")} disabled={locked} onChange={event => update(current => ({ ...current, guide: { ...current.guide, dos: lines(event.target.value) } }))} /></label>
          <label className={css.field}><span>Don&apos;t (yang dihindari)</span>
            <textarea className="textarea" rows={6} value={draft.guide.donts.join("\n")} disabled={locked} onChange={event => update(current => ({ ...current, guide: { ...current.guide, donts: lines(event.target.value) } }))} /></label>
        </section>

        <section className={css.panel} aria-labelledby="pohon-peserta">
          <h2 id="pohon-peserta" className={css.h}>Peserta</h2>
          <p className={css.summary}><strong>Kantor Yogyakarta: {state.pool.total} orang ikut</strong> · {state.pool.men} cowok · {state.pool.women} cewek{state.pool.unknown ? ` · ${state.pool.unknown} belum diisi` : ""} · {state.pool.excluded} tidak ikut</p>
          <p className={css.hint}>Yang dicentang tidak ikut diacak. Jumlah di atas mengikuti pengaturan yang sudah disimpan.</p>
          <div className={css.checks}>
            <span className={css.checkTitle}>Kategori</span>
            {state.categories.map(category => <label key={category}><input type="checkbox" checked={draft.rules.excludeCategories.includes(category)} disabled={locked}
              onChange={() => update(current => ({ ...current, rules: { ...current.rules, excludeCategories: toggle(current.rules.excludeCategories, category) } }))} />{CATEGORY_LABEL[category] ?? category}</label>)}
          </div>
          <div className={css.checks}>
            <span className={css.checkTitle}>Business unit</span>
            {state.units.map(unit => <label key={unit}><input type="checkbox" checked={draft.rules.excludeUnits.includes(unit)} disabled={locked}
              onChange={() => update(current => ({ ...current, rules: { ...current.rules, excludeUnits: toggle(current.rules.excludeUnits, unit) } }))} />{unit}</label>)}
          </div>
        </section>

        <section className={css.panel} aria-labelledby="pohon-bali">
          <h2 id="pohon-bali" className={css.h}>Kantor Bali</h2>
          <p className={css.summary}><strong>{state.bali.total} orang</strong>{state.bali.names.length ? `: ${state.bali.names.join(", ")}` : ""}</p>
          <p className={css.hint}>Orang di business unit yang dicentang, termasuk DW, ditambah nama di bawah. Mereka hanya diacak ke lokasi Kantor Bali. Jumlah di atas mengikuti pengaturan yang sudah disimpan.</p>
          {baliSpots === 0 && (draft.rules.baliUnits.length > 0 || draft.rules.baliIds.length > 0) && <Notice tone="warning">Belum ada lokasi Kantor Bali, jadi orang Kantor Bali tidak ikut diacak. Tambahkan lokasi di bagian Bali.</Notice>}
          <div className={css.checks}>
            <span className={css.checkTitle}>Business unit</span>
            {state.units.map(unit => <label key={unit}><input type="checkbox" checked={draft.rules.baliUnits.includes(unit)} disabled={locked}
              onChange={() => update(current => ({ ...current, rules: { ...current.rules, baliUnits: toggle(current.rules.baliUnits, unit) } }))} />{unit}</label>)}
          </div>
          <span className={css.checkTitle}>Tambahan (yang business unit-nya belum tercatat)</span>
          {draft.rules.baliIds.length > 0 && <ul className={css.list}>{draft.rules.baliIds.map(id => <li key={id}><UserRound aria-hidden /><span><strong>{staffNames.get(id) ?? "Tidak ditemukan"}</strong></span>
            <ConsoleButton className={css.danger} icon={<X size={16} aria-hidden />} disabled={locked} aria-label={`Lepas ${staffNames.get(id) ?? ""}`} onClick={() => update(current => ({ ...current, rules: { ...current.rules, baliIds: current.rules.baliIds.filter(item => item !== id) } }))}>Lepas</ConsoleButton></li>)}</ul>}
          <label className={css.search}><span className="sr-only">Cari nama karyawan</span><Search aria-hidden />
            <input className="input" type="search" value={baliWho} placeholder="Cari nama karyawan" disabled={locked || draft.rules.baliIds.length >= 30} onChange={event => setBaliWho(event.target.value)} /></label>
          {foundStaff.length > 0 && <ul className={css.list}>{foundStaff.map(person => <li key={person.id}>
            <button type="button" className={css.pick} disabled={locked} onClick={() => { update(current => ({ ...current, rules: { ...current.rules, baliIds: [...current.rules.baliIds, person.id] } })); setBaliWho(""); }}>
              <UserRound aria-hidden /><span><strong>{person.name}</strong><small>{person.unit || "Business unit belum diisi"}</small></span><em>Pilih</em>
            </button></li>)}</ul>}
        </section>
      </div>
    </fieldset>}

    {tab === "kelompok" && <div className={css.grid}><section className={css.panel} aria-labelledby="pohon-kelompok">
      <div className={css.status}>
        <div>
          <h2 id="pohon-kelompok" className={css.h}>{!drawn ? "Belum diacak" : state.setup.revealed ? "Lokasi sudah diumumkan" : `Peserta memutar roda: ${spunTotal} dari ${drawnTotal}`}</h2>
          <p className={css.hint}>{drawn ? `Diacak ${when(state.drawnAt)} WIB.` : "Acak kelompok setelah lokasi dan peserta selesai diatur."} Peserta bisa memutar roda kapan saja setelah diacak. Begitu roda berhenti, foto dan namanya langsung muncul di TV dan teman sekelompoknya di HP-nya. Nama tempat dekorasi baru dibuka setelah Selesai memutar ditekan.</p>
          {drawn && <label className={css.front}><input type="checkbox" checked={state.setup.showCount} disabled={locked}
            onChange={event => { void send({ method: "POST", body: { action: event.target.checked ? "hitung" : "tanpa-hitung" } }); }} />Tampilkan jumlah yang sudah memutar di TV</label>}
        </div>
        <div className={css.actions}>
          <ConsoleButton icon={<Shuffle size={18} aria-hidden />} disabled={locked || !!state.demo || state.setup.spots.length < 2} onClick={() => { void draw(); }}>{drawn ? "Acak ulang" : "Acak kelompok"}</ConsoleButton>
          {drawn && (state.setup.revealed
            ? <ConsoleButton icon={<Lock size={18} aria-hidden />} disabled={locked} onClick={() => { void reveal(false); }}>Tutup pengumuman</ConsoleButton>
            : <ConsoleButton variant="primary" icon={<Megaphone size={18} aria-hidden />} disabled={locked} onClick={() => { void reveal(true); }}>Selesai memutar</ConsoleButton>)}
        </div>
      </div>
      {drawn && <table className={css.table}>
        <thead><tr><th scope="col">Simbol dan lokasi</th><th scope="col">Orang</th><th scope="col">Cowok</th><th scope="col">Cewek</th><th scope="col">Sudah memutar</th></tr></thead>
        <tbody>{state.setup.spots.map((spot, index) => {
          const stat = state.stats.find(item => item.spotId === spot.id);
          return <tr key={spot.id}>
            <td><span className={css.cell}><span className={css.symbol} style={{ background: PLATES[index].color, color: PLATES[index].ink, ["--cut" as string]: PLATES[index].color }}><Cookie kind={PLATES[index].cookie} size={26} /></span><span><strong>{spot.name}</strong><small>{PLATES[index].name} · {siteOf(spot) === "bali" ? "Bali" : "Yogyakarta"}</small></span></span></td>
            <td data-label="Orang">{stat?.size ?? 0}</td><td data-label="Cowok">{stat?.men ?? 0}</td><td data-label="Cewek">{stat?.women ?? 0}{stat?.unknown ? ` (+${stat.unknown})` : ""}</td><td data-label="Sudah memutar"><span className={css.spun}>{stat?.spun ?? 0} dari {stat?.size ?? 0}<i style={{ width: `${stat?.size ? Math.round(((stat.spun ?? 0) / stat.size) * 100) : 0}%` }} /></span></td>
          </tr>;
        })}</tbody>
      </table>}
      {drawn && <div className={css.actions}><ConsoleButton className={css.danger} icon={<Eraser size={18} aria-hidden />} disabled={locked || !!state.demo} onClick={() => { void empty(); }}>Kosongkan hasil</ConsoleButton></div>}
    </section>
    <section className={css.panel} aria-labelledby="pohon-tv">
      <h2 id="pohon-tv" className={css.h}>Layar TV, langsung</h2>
      <div className={css.tvFrame}><iframe src={tvSrc} title="Layar TV Christmas Tree Lighting, tampil langsung" loading="lazy" /></div>
      <p className={css.hint}>Layar yang sama dengan TV kantor: ikut berubah saat peserta memutar dan saat Selesai memutar ditekan. Untuk menayangkannya, tekan Buka layar TV di atas (perlu login admin di TV itu).</p>
      <p className={css.hint}>TV terdaftar? Buka alamatnya dari <a href={wamAdminPath.tv}>TV Announcement</a> dan tambahkan <code>/treelight</code>: <code>/tv/&lt;alamat&gt;/treelight</code>.</p>
    </section>
    </div>}
    {picking && <Sheet title="Mulai demo" onClose={() => setPicking(false)}>
      <div className="stack">
        <p className={css.hint}>Pilih dulu siapa yang ikut demo (paling banyak 20), misalnya akunmu dan panitia. Hanya mereka yang diacak dan melihat roda; peserta lain tidak melihat apa pun. Hasil yang ada sekarang disimpan dan kembali saat kamu menekan Kembalikan.</p>
        {demoIds.length > 0 && <ul className={css.list}>{demoIds.map(id => <li key={id}><UserRound aria-hidden /><span><strong>{names.get(id) ?? "Tidak ditemukan"}</strong></span>
          <ConsoleButton className={css.danger} icon={<X size={16} aria-hidden />} disabled={locked} aria-label={`Lepas ${names.get(id) ?? ""}`} onClick={() => setDemoIds(current => current.filter(item => item !== id))}>Lepas</ConsoleButton></li>)}</ul>}
        <label className={css.search}><span className="sr-only">Cari nama</span><Search aria-hidden />
          <input className="input" type="search" value={who} placeholder="Cari nama peserta" autoFocus disabled={locked || demoIds.length >= 20} onChange={event => setWho(event.target.value)} /></label>
        {foundPeople.length > 0 && <ul className={css.list}>{foundPeople.map(person => <li key={person.id}>
          <button type="button" className={css.pick} disabled={locked} onClick={() => { setDemoIds(current => [...current, person.id]); setWho(""); }}>
            <UserRound aria-hidden /><span><strong>{person.name}</strong></span><em>Pilih</em>
          </button></li>)}</ul>}
        <div className={css.actions}><ConsoleButton variant="primary" icon={<FlaskConical size={18} aria-hidden />} disabled={locked || !demoIds.length} onClick={() => { void startDemo(); }}>Mulai demo{demoIds.length ? ` (${demoIds.length} orang)` : ""}</ConsoleButton></div>
      </div>
    </Sheet>}
    {confirmDialog}
  </div>;
}
