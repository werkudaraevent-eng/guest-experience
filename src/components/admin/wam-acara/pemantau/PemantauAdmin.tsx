"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ImageIcon, RefreshCw } from "lucide-react";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { Sheet } from "@/components/admin/shared/Sheet";
import { ConsoleButton, FilterChips, Pill, SearchField, SegmentedControl } from "@/components/console";
import { Notice } from "@/components/ui";
import {
  applyDecision, CONTENT_KINDS, CONTENT_STATES, contentKindLabels, contentStateLabels, filterContent, firstDirection, inGroup, matches, POINT_PARTS, hasQuality, pointText, sortPeople, stateCell,
  type ContentFilter, type ContentKind, type ContentRow, type ContentState, type DecisionRequest, type Direction, type Judgement, type PemantauData, type PersonDetail, type PersonRow, type PersonSort, type QualityFilter,
} from "@/lib/main-wam/admin/pemantau";
import { POST_VERDICTS, postVerdictLabels } from "@/lib/main-wam/kualitas";
import { adminWhen } from "@/lib/main-wam/modul/admin";
import { wibTime } from "@/lib/main-wam/rundown";
import { mainWamAdminApi } from "@/lib/routes";
import { PointCell } from "./PointCell";
import { PostSheet } from "./PostSheet";
import { VerdictPill } from "./VerdictPill";
import css from "./pemantau.module.css";

const number = (value: number) => value.toLocaleString("id-ID");
/** Rows drawn at once; the rest follows on request, so a long list stays quick. */
const PAGE = 50;
/** Coming back to the page after this long reads it again. */
const STALE_MS = 60_000;
type Tab = "peserta" | "konten";
type Part = "poin" | "konten";

/**
 * Admin WAM 2026 → Pemantau: two tables, the points per person (a row opens every point behind the total) and everything
 * people sent. A row of content opens the post, where it can be hidden (PostSheet); approving and points by hand stay on
 * their own pages. Full names (aturan-wam §4).
 */
export function PemantauAdmin({ initial, sample }: { initial: PemantauData | null; /** Dev preview only: the details, without the API. */ sample?: (id: string) => PersonDetail }) {
  const [data, setData] = useState(initial);
  const [tab, setTab] = useState<Tab>("peserta");
  const [openId, setOpenId] = useState<string | null>(null);
  const [part, setPart] = useState<Part>("poin");
  const [postKey, setPostKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initial ? "" : "Data belum bisa dibaca. Tekan Muat ulang.");
  const [done, setDone] = useState("");
  const reading = useRef(false);

  const reload = useCallback(async () => {
    if (sample || reading.current) return;
    reading.current = true;
    setBusy(true);
    try { setData((await adminRequest<PemantauData>(mainWamAdminApi.monitor)).data!); setError(""); }
    catch (problem) { setError(errorMessage(problem)); }
    finally { reading.current = false; setBusy(false); }
  }, [sample]);
  useEffect(() => {
    const back = () => { if (document.visibilityState === "visible" && data && Date.now() - Date.parse(data.at) > STALE_MS) void reload(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [data, reload]);

  const decide = useCallback(async (request: DecisionRequest) => {
    if (!sample) await adminRequest(mainWamAdminApi.monitor, { method: "POST", body: JSON.stringify(request) });
    // Shown at once; the read after it brings who did it and the points.
    setData(now => now && { ...now, content: applyDecision(now.content, request) });
    if (request.action === "hapus" && request.key.startsWith("foto:")) { setPostKey(null); setDone("Postingan sudah dihapus."); }
    void reload();
  }, [sample, reload]);

  const judge = useCallback(async (judgement: Judgement) => {
    if (!sample) await adminRequest(mainWamAdminApi.monitorJudge, { method: "POST", body: JSON.stringify(judgement) });
    await reload();
  }, [sample, reload]);

  const open = openId ? data?.people.find(person => person.id === openId) ?? null : null;
  const post = postKey ? data?.content.find(row => row.key === postKey) ?? null : null;
  const openPost = useCallback((key: string) => { setDone(""); setPostKey(key); }, []);
  const openPerson = useCallback((id: string) => { setDone(""); setPostKey(null); setPart("poin"); setOpenId(id); }, []);
  const close = useCallback(() => setOpenId(null), []);
  // Back to the person whose list it was opened from, if any.
  const closePost = useCallback(() => setPostKey(null), []);
  return <div className={css.stack}>
    <div className={css.head}>
      {data && <SegmentedControl<Tab> label="Tabel" value={tab} onChange={setTab} options={[
        { value: "peserta", label: "Poin peserta" }, { value: "konten", label: "Semua konten" },
      ]} />}
      <span className={css.fresh}>
        {data && <span>Data pukul {wibTime(data.at).replace(":", ".")}</span>}
        <ConsoleButton icon={<RefreshCw size={16} aria-hidden />} disabled={busy} onClick={() => void reload()}>{busy ? "Memuat" : "Muat ulang"}</ConsoleButton>
      </span>
    </div>
    <div aria-live="polite">
      {error && <Notice tone="error">{error}</Notice>}
      {done && <Notice tone="success">{done}</Notice>}
      {!!data?.missing.length && <Notice tone="warning">Belum terbaca: {data.missing.join(", ")}. Jumlah konten di bawah belum lengkap. Tekan Muat ulang.</Notice>}
    </div>
    {data && tab === "peserta" && <PeopleTable data={data} onOpen={openPerson} />}
    {data && tab === "konten" && <AllContent data={data} onOpen={openPerson} onPost={openPost} live={!sample} />}
    {data && open && !post && <PersonSheet key={open.id} person={open} content={data.content} version={data.at} part={part} onPart={setPart} onPost={setPostKey} onClose={close} sample={sample} />}
    {data && post && <PostSheet key={post.key} row={post} content={data.content} live={!sample} onPerson={openPerson} onPost={setPostKey} onDecide={decide} onJudge={judge} onReload={reload} onClose={closePost} />}
  </div>;
}

function GroupSelect({ groups, value, onChange }: { groups: PemantauData["groups"]; value: string; onChange: (value: string) => void }) {
  return <select className={css.select} aria-label="Kelompok" value={value} onChange={event => onChange(event.target.value)}>
    <option value="semua">Semua kelompok</option>
    {groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
    <option value="tanpa">Di luar kelompok</option>
  </select>;
}

/* ── Poin peserta ─────────────────────────────────────────────────────────────────────────────── */

function PeopleTable({ data, onOpen }: { data: PemantauData; onOpen: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("semua");
  const [sort, setSort] = useState<{ key: PersonSort; direction: Direction }>({ key: "total", direction: "turun" });
  const rows = useMemo(() => sortPeople(data.people.filter(person => inGroup(group, person.groupId) && matches(query, person.name, person.department)), sort.key, sort.direction), [data.people, query, group, sort]);
  const by = (key: PersonSort) => setSort(now => now.key === key ? { key, direction: now.direction === "naik" ? "turun" : "naik" } : { key, direction: firstDirection(key) });
  const head = (key: PersonSort, label: string, className?: string) => {
    const active = sort.key === key;
    return <th key={key} scope="col" className={className} aria-sort={active ? (sort.direction === "naik" ? "ascending" : "descending") : undefined}>
      <button type="button" className={css.sort} onClick={() => by(key)}>{label}{active && (sort.direction === "naik" ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />)}</button>
    </th>;
  };
  return <div className={css.area}>
    <div className={css.tools}>
      <SearchField label="Cari peserta" placeholder="Cari nama atau departemen" value={query} onChange={setQuery} />
      <GroupSelect groups={data.groups} value={group} onChange={setGroup} />
      <select className={`${css.select} ${css.phoneOnly}`} aria-label="Urutkan" value={sort.key} onChange={event => { const key = event.target.value as PersonSort; setSort({ key, direction: firstDirection(key) }); }}>
        <option value="total">Urut: total poin</option><option value="konten">Urut: jumlah konten</option><option value="terakhir">Urut: terakhir aktif</option><option value="nama">Urut: nama</option><option value="kelompok">Urut: kelompok</option>
        {POINT_PARTS.map(part => <option key={part.key} value={part.key}>Urut: {part.label}</option>)}
      </select>
      <span className={css.count} role="status">{number(rows.length)} orang</span>
    </div>
    <div className={css.tableWrap}>
      <table className={`${css.table} ${css.people}`} aria-label="Poin peserta">
        <thead><tr>
          {head("nama", "Peserta")}{head("kelompok", "Kelompok")}{head("total", "Total poin", css.num)}
          {POINT_PARTS.map(part => head(part.key, part.label, `${css.num} ${css.part}`))}
          {head("konten", "Konten", css.num)}{head("terakhir", "Terakhir aktif", css.last)}
        </tr></thead>
        <tbody>
          {rows.map(person => <tr key={person.id} className={css.clickable} onClick={() => onOpen(person.id)}>
            <th scope="row"><button type="button" className={css.name} onClick={event => { event.stopPropagation(); onOpen(person.id); }}>{person.name}</button><small>{person.department}</small></th>
            <td className={css.team}>{person.group ?? <span className={css.none}>Di luar kelompok</span>}</td>
            <td className={`${css.num} ${css.total}`} data-label="Poin">{number(person.total)}</td>
            {POINT_PARTS.map(part => <td key={part.key} className={`${css.num} ${css.part}`}><Zero value={person.parts[part.key]} /></td>)}
            <td className={css.num} data-label="Konten"><Zero value={person.content} /></td>
            <td className={css.last}><span className={css.when}>{person.lastAt ? adminWhen(person.lastAt) : "Belum ada"}</span></td>
          </tr>)}
        </tbody>
      </table>
      {!rows.length && <p className={css.empty}>{data.people.length ? "Tidak ada peserta yang cocok. Ubah kata pencarian atau kelompoknya." : "Belum ada peserta dengan akun WAM aktif."}</p>}
    </div>
    <p className={css.note}>Total adalah poin pribadi, sama dengan Rincian poin di HP peserta. Poin tim dari game tidak termasuk. Ketuk satu baris untuk melihat tiap poinnya.</p>
  </div>;
}
/** A 0 stays readable but steps back, so what was earned stands out. */
const Zero = ({ value }: { value: number }) => <span className={value ? undefined : css.none}>{number(value)}</span>;

/* ── Semua konten ─────────────────────────────────────────────────────────────────────────────── */

function AllContent({ data, onOpen, onPost, live }: { data: PemantauData; onOpen: (id: string) => void; onPost: (key: string) => void; live: boolean }) {
  const [filter, setFilter] = useState<ContentFilter>({ kind: "semua", state: "semua", group: "semua", query: "", quality: "semua" });
  const set = (change: Partial<ContentFilter>) => setFilter(now => ({ ...now, ...change }));
  // The counts on the chips follow the other filters.
  const inScope = useMemo(() => filterContent(data.content, { ...filter, kind: "semua" }), [data.content, filter]);
  const qualities = useMemo(() => filterContent(data.content, { ...filter, quality: "semua" }), [data.content, filter]);
  const rows = useMemo(() => filterContent(inScope, { ...filter, state: "semua", group: "semua", query: "", quality: "semua" }), [inScope, filter]);
  return <>
    <FilterChips<ContentKind | "semua"> label="Jenis konten" value={filter.kind} onChange={kind => set({ kind })} chips={[
      { value: "semua", label: "Semua", count: inScope.length }, ...CONTENT_KINDS.map(kind => ({ value: kind, label: contentKindLabels[kind], count: inScope.filter(row => row.kind === kind).length })),
    ]} />
    <div className={css.tools}>
      <SearchField label="Cari konten" placeholder="Cari nama atau isi konten" value={filter.query} onChange={query => set({ query })} />
      <GroupSelect groups={data.groups} value={filter.group} onChange={group => set({ group })} />
      <select className={css.select} aria-label="Status" value={filter.state} onChange={event => set({ state: event.target.value as ContentState | "semua" })}>
        <option value="semua">Semua status</option>
        {CONTENT_STATES.map(state => <option key={state} value={state}>{contentStateLabels[state]}</option>)}
      </select>
      <select className={css.select} aria-label="Penilaian" value={filter.quality} onChange={event => set({ quality: event.target.value as QualityFilter })}>
        <option value="semua">Semua penilaian</option>
        {([...POST_VERDICTS, "belum"] as const).map(quality => <option key={quality} value={quality}>{quality === "belum" ? "Belum dinilai" : postVerdictLabels[quality]} ({number(qualities.filter(row => hasQuality(row, quality)).length)})</option>)}
      </select>
    </div>
    <ContentTable key={`${filter.kind}|${filter.state}|${filter.group}|${filter.quality}|${filter.query}`} rows={rows} onOpen={onOpen} onPost={onPost} live={live}
      empty={data.content.length ? "Tidak ada konten yang cocok. Ubah saringannya." : "Belum ada peserta yang mengirim konten."} />
    <p className={css.note}>Ketuk satu baris untuk melihat postingannya, menyembunyikannya, atau menghapusnya. Postingan yang disembunyikan, spam, atau buatan AI tidak memberi poin. Penilaian Ragu tetap mendapat poin dan sebaiknya kamu periksa. Poin bertanda tim masuk ke kelompok, bukan ke total pribadi. Poin komentar dan reaksi dihitung sekali per hari, lihat rincian orangnya. Isi vote, nilai Karaoke, dan jawaban Silent Meeting rahasia, jadi tidak ada di sini.</p>
  </>;
}

/** The small pictures of the rows on screen, asked for together. */
function useThumbs(rows: readonly ContentRow[], live: boolean): Record<string, string> {
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const asked = useRef(new Set<string>());
  const wanted = rows.filter(row => row.photo).map(row => row.key).join("|");
  useEffect(() => {
    if (!live) return;
    const fresh = wanted.split("|").filter(key => key && !asked.current.has(key));
    for (let at = 0; at < fresh.length; at += PAGE) {
      const keys = fresh.slice(at, at + PAGE);
      keys.forEach(key => asked.current.add(key));
      adminRequest<Record<string, string>>(mainWamAdminApi.monitorThumbs(...keys)).then(({ data }) => setThumbs(now => ({ ...now, ...data })))
        // Without its picture a row still says everything else; the next change of the list asks again.
        .catch(() => keys.forEach(key => asked.current.delete(key)));
    }
  }, [wanted, live]);
  return thumbs;
}

function ContentTable({ rows, onOpen, onPost, live, empty, person = true }: { rows: readonly ContentRow[]; onOpen?: (id: string) => void; onPost: (key: string) => void; live: boolean; empty: string; /** false inside one person's sheet. */ person?: boolean }) {
  const [shown, setShown] = useState(PAGE);
  const visible = rows.slice(0, shown);
  const thumbs = useThumbs(visible, live);
  return <>
    <div className={css.tableWrap}>
      <table className={`${css.table} ${css.content}`} aria-label="Konten">
        <thead><tr><th scope="col">Isi</th>{person && <th scope="col">Peserta</th>}<th scope="col">Jenis</th><th scope="col">Status</th><th scope="col">Penilaian</th><th scope="col" className={css.num}>Poin</th><th scope="col">Waktu</th></tr></thead>
        <tbody>
          {visible.map(row => <tr key={row.key} className={css.clickable} onClick={() => onPost(row.key)}>
            <td className={css.what}><button type="button" className={css.post} onClick={event => { event.stopPropagation(); onPost(row.key); }}>
              {row.photo && <span className={css.thumb}>{thumbs[row.key]
                // eslint-disable-next-line @next/next/no-img-element -- a short-lived storage address
                ? <img src={thumbs[row.key]} alt="" width={56} height={56} loading="lazy" decoding="async" /> : <ImageIcon size={20} aria-hidden />}</span>}
              <span className={css.words}>{row.title && <strong>{row.title}</strong>}{row.text ? <span>{row.text}</span> : !row.title && <span className={css.none}>Tanpa caption</span>}</span>
            </button></td>
            {person && <td className={css.who}>{onOpen ? <button type="button" className={css.name} onClick={event => { event.stopPropagation(); onOpen(row.personId); }}>{row.person}</button> : row.person}<small>{row.group ?? "Di luar kelompok"}</small></td>}
            <td className={css.kind}>{contentKindLabels[row.kind]}</td>
            <td><Pill tone={stateCell(row).tone}>{stateCell(row).label}</Pill></td>
            <td className={css.verdict}><VerdictPill row={row} /></td>
            <td className={css.num} data-label="Poin"><PointCell row={row} /></td>
            <td><span className={css.when}>{adminWhen(row.at)}</span></td>
          </tr>)}
        </tbody>
      </table>
      {!rows.length && <p className={css.empty}>{empty}</p>}
    </div>
    {rows.length > shown && <div className={css.more}><ConsoleButton onClick={() => setShown(now => now + PAGE)}>Tampilkan {Math.min(PAGE, rows.length - shown)} lagi</ConsoleButton><span>{number(visible.length)} dari {number(rows.length)}</span></div>}
  </>;
}

/* ── Satu orang ───────────────────────────────────────────────────────────────────────────────── */

function PersonSheet({ person, content, version, part, onPart, onPost, onClose, sample }: {
  person: PersonRow; content: readonly ContentRow[]; /** Changes when the page was read again. */ version: string;
  part: Part; onPart: (part: Part) => void; onPost: (key: string) => void; onClose: () => void; sample?: (id: string) => PersonDetail;
}) {
  const [detail, setDetail] = useState<PersonDetail | null>(() => sample?.(person.id) ?? null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (sample) return;
    const stop = new AbortController();
    adminRequest<PersonDetail>(mainWamAdminApi.monitorPerson(person.id), { signal: stop.signal })
      .then(({ data }) => { setDetail(data!); setError(""); })
      .catch(problem => { if (!stop.signal.aborted) setError(errorMessage(problem)); });
    return () => stop.abort();
  }, [person.id, version, attempt, sample]);
  const own = useMemo(() => content.filter(row => row.personId === person.id), [content, person.id]);
  const team = own.filter(row => row.team);
  const sent = useMemo(() => new Set(own.map(row => row.key)), [own]);
  const photo = (key: string | null) => (key && sent.has(key) ? () => onPost(key) : undefined);

  return <Sheet title={person.name} onClose={onClose} wide>
    <dl className={css.facts}>
      <div><dt>Total poin</dt><dd className={css.big}>{number(detail?.total ?? person.total)}</dd></div>
      <div><dt>Kelompok</dt><dd>{person.group ?? "Di luar kelompok"}</dd></div>
      <div><dt>Departemen</dt><dd>{person.department || "Belum diisi"}</dd></div>
      <div><dt>Terakhir aktif</dt><dd>{person.lastAt ? adminWhen(person.lastAt) : "Belum ada"}</dd></div>
    </dl>
    <SegmentedControl<Part> label="Bagian" value={part} onChange={onPart} options={[{ value: "poin", label: "Rincian poin" }, { value: "konten", label: `Konten (${number(own.length)})` }]} />
    {part === "konten" && <ContentTable rows={own} onPost={onPost} live={!sample} person={false} empty="Orang ini belum mengirim konten." />}
    {part === "poin" && error && <Notice tone="error">{error} <button type="button" className={css.name} onClick={() => { setError(""); setAttempt(now => now + 1); }}>Coba lagi</button></Notice>}
    {part === "poin" && !detail && !error && <p className={css.note} role="status">Memuat rincian poin {person.name}</p>}
    {part === "poin" && detail && <>
      <Lines label="Rincian poin pribadi" empty="Belum ada poin pribadi." foot={<tr><th scope="row" colSpan={3}>Total poin pribadi</th><td className={css.num}>{number(detail.total)}</td></tr>}
        rows={detail.lines.map(line => ({ id: line.id, at: line.at ? adminWhen(line.at) : "Dihitung otomatis", source: line.source, detail: line.detail, points: pointText(line.points), onPhoto: photo(line.photoKey) }))} />
      {(team.length > 0 || detail.games.length > 0) && <section className={css.section}>
        <h3>Untuk tim</h3>
        <p className={css.note}>Tidak masuk total pribadi. BNS, Jatim Park, dan misi kelompok masuk utuh ke tim. Game di kereta masuk sebagai rata-rata semua anggota.</p>
        <Lines label="Poin untuk tim" empty="" rows={[
          ...team.map(row => ({ id: row.key, at: adminWhen(row.at), source: contentKindLabels[row.kind], detail: `${row.title}, ${stateCell(row).label.toLowerCase()}`, points: row.practice ? "Latihan" : pointText(row.points ?? 0), onPhoto: row.photo ? photo(row.key) : undefined })),
          ...detail.games.map(game => ({ id: game.id, at: adminWhen(game.at), source: game.game, detail: game.detail, points: game.practice ? "Latihan" : pointText(game.points) })),
        ]} />
      </section>}
    </>}
  </Sheet>;
}

function Lines({ label, rows, foot, empty }: { label: string; rows: { id: string; at: string; source: string; detail: string; points: string; onPhoto?: () => void }[]; foot?: ReactNode; empty: string }) {
  if (!rows.length) return <p className={css.note}>{empty}</p>;
  return <div className={css.tableWrap}>
    <table className={`${css.table} ${css.lines}`} aria-label={label}>
      <thead><tr><th scope="col">Waktu</th><th scope="col">Sumber</th><th scope="col">Keterangan</th><th scope="col" className={css.num}>Poin</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}>
        <td><span className={css.when}>{row.at}</span></td><td className={css.source}>{row.source}</td>
        <td className={css.detail}>{row.detail}{row.onPhoto && <> <button type="button" className={css.link} onClick={row.onPhoto}>Buka postingan</button></>}</td>
        <td className={`${css.num} ${css.earned}`}>{row.points}</td>
      </tr>)}</tbody>
      {foot && <tfoot>{foot}</tfoot>}
    </table>
  </div>;
}
