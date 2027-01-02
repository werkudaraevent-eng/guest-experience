"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, Check, Copy, ExternalLink, Images, KeyRound, Pencil, CirclePause, Play, Plus, Trash2 } from "lucide-react";
import { ConsoleButton, ConsoleButtonLink, PageHeader, Pill, type Crumb } from "@/components/console";
import { Notice } from "@/components/ui";
import { adminRequest } from "@/components/admin/shared/api";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import { described, Field, MessageLine, problemsOf, useRun, Waiting, type Message, type Problems } from "@/components/admin/wam-acara/isi/fields";
import { Sheet, SheetError } from "@/components/admin/wam-acara/isi/Sheet";
import { adminWhen } from "@/lib/main-wam/modul/admin";
import { wibDate, wibTime } from "@/lib/main-wam/rundown";
import { sourceOf, TEAM_NAME } from "@/lib/main-wam/fotografer/album";
import { photographerStatusWords, photographerStatusTone } from "@/lib/main-wam/fotografer/admin-words";
import { mainWamAdminApi, mainWamAdminPath } from "@/lib/routes";
import type { AdminFotografer, AdminPhotographer } from "@/lib/server/main-wam/fotografer/admin";
import css from "@/components/admin/wam-acara/isi/isi.module.css";
import own from "./fotografer-admin.module.css";

/*
 * Admin WAM 2026 → Fotografer, in two parts (owner, 2 Jan 2027: photographers and the team's interns apart). Fotografer: people from
 * outside, each with one private upload link that "Salin tautan" copies at any time; it can be replaced (the old one stops at once),
 * revoked, or given an expiry. Tim WAM: what Panitia WAM and the interns upload in the app, signed in, so there is no link, only a stop.
 * Photos and albums are managed on each one's own page.
 */

type SheetState = { type: "edit"; photographer: AdminPhotographer | null } | { type: "link"; name: string; address: string; title: string; renewed?: boolean } | null;
type LinkAnswer = { id?: string; link: string; address: string };

/** "2027-01-08T23:59" (WIB, for <input type="datetime-local">) ↔ an ISO instant. */
const toLocal = (iso: string | null) => (iso ? `${wibDate(iso)}T${wibTime(iso)}` : "");
const fromLocal = (value: string) => (value ? `${value}:00+07:00` : null);

export function PhotographersAdmin({ initial, crumbs, title = "Fotografer", previewSheet }: {
  initial: AdminFotografer; crumbs: readonly Crumb[]; title?: string;
  /** Dev preview only: the sheet shown at first (the link sheet needs a real answer, so the preview fakes one). */
  previewSheet?: "tambah" | "ubah" | "tautan";
}) {
  const [board, setBoard] = useState(initial);
  const [sheet, setSheet] = useState<SheetState>(() => previewSheet === "tambah" ? { type: "edit", photographer: null }
    : previewSheet === "ubah" ? { type: "edit", photographer: initial.photographers[0] ?? null }
      : previewSheet === "tautan" ? { type: "link", name: initial.photographers[0]?.name ?? "Rina Lensa", address: `https://wam.example/wam2026/fotografer/fg_${"x".repeat(43)}`, title: "Fotografer ditambahkan" } : null);
  const [message, setMessage] = useState<Message>(null);
  const { busy, run } = useRun(setMessage);
  const [confirm, confirmDialog] = useConfirm();
  const { migrated, storageReady } = board;

  async function reload() {
    const fresh = await adminRequest<AdminFotografer>(mainWamAdminApi.photographers);
    setBoard(fresh.data!);
  }

  async function save(photographer: AdminPhotographer | null, input: { name: string; studio: string; expiresAt: string | null }): Promise<boolean> {
    return run("simpan", async () => {
      const body = { name: input.name, studio: input.studio || null, expiresAt: input.expiresAt };
      if (photographer) {
        const result = await adminRequest(mainWamAdminApi.photographer(photographer.id), { method: "PATCH", body: JSON.stringify(body) });
        await reload(); setSheet(null);
        return result.message;
      }
      const made = await adminRequest<LinkAnswer>(mainWamAdminApi.photographers, { method: "POST", body: JSON.stringify(body) });
      await reload();
      setSheet({ type: "link", name: input.name, address: made.data!.address, title: "Fotografer ditambahkan" });
    }, error => { setProblems(problemsOf(error)); });
  }
  const [problems, setProblems] = useState<Problems>({});
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 4000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function renew(photographer: AdminPhotographer) {
    if (!(await confirm({ title: `Buat tautan baru untuk ${photographer.name}?`, body: "Tautan lama langsung berhenti bekerja. Kirim tautan baru ke fotografer; foto yang sudah terkirim tetap ada.", confirmLabel: "Buat tautan baru" }))) return;
    await run(`tautan-${photographer.id}`, async () => {
      const made = await adminRequest<LinkAnswer>(mainWamAdminApi.photographerLink(photographer.id), { method: "POST", body: JSON.stringify({}) });
      await reload();
      setSheet({ type: "link", name: photographer.name, address: made.data!.address, title: "Tautan baru", renewed: true });
    });
  }
  /** The link again, straight to the clipboard; a browser that refuses (the answer took too long) gets it in a sheet to copy there. */
  async function copyLink(photographer: AdminPhotographer) {
    setCopied(null);
    await run(`salin-${photographer.id}`, async () => {
      const { data } = await adminRequest<LinkAnswer>(mainWamAdminApi.photographerLink(photographer.id));
      try { await navigator.clipboard.writeText(data!.address); setCopied(photographer.id); }
      catch { setSheet({ type: "link", name: photographer.name, address: data!.address, title: "Salin tautan" }); }
    });
  }
  async function stopTeam(team: AdminPhotographer) {
    if (!(await confirm({ title: "Hentikan unggahan Tim WAM?", body: "Panitia dan intern tidak bisa mengunggah ke Galeri sampai dibuka lagi. Foto yang sudah terkirim tetap tampil, dan tautan fotografer tetap bekerja.", confirmLabel: "Hentikan unggahan", danger: true }))) return;
    await run("tim", async () => { const result = await adminRequest(mainWamAdminApi.photographerLink(team.id), { method: "DELETE" }); await reload(); return result.message; });
  }
  async function openTeam(team: AdminPhotographer) {
    await run("tim", async () => { const result = await adminRequest(mainWamAdminApi.photographerLink(team.id), { method: "POST", body: JSON.stringify({}) }); await reload(); return result.message; });
  }
  async function revoke(photographer: AdminPhotographer) {
    if (!(await confirm({ title: `Cabut tautan ${photographer.name}?`, body: "Fotografer tidak bisa mengunggah lagi dengan tautan ini. Foto yang sudah terkirim tetap tampil di Galeri. Tautan baru bisa dibuat kapan saja.", confirmLabel: "Cabut tautan", danger: true }))) return;
    await run(`cabut-${photographer.id}`, async () => { const result = await adminRequest(mainWamAdminApi.photographerLink(photographer.id), { method: "DELETE" }); await reload(); return result.message; });
  }
  async function remove(photographer: AdminPhotographer) {
    if (!(await confirm({ title: `Hapus ${photographer.name}?`, body: "Fotografer ini dihapus dari daftar. Hanya bisa kalau tidak ada foto yang tersisa.", confirmLabel: "Hapus fotografer", danger: true }))) return;
    await run(`hapus-${photographer.id}`, async () => { const result = await adminRequest(mainWamAdminApi.photographer(photographer.id), { method: "DELETE" }); await reload(); return result.message; });
  }

  const photographers = board.photographers.filter(item => sourceOf(item.id) === "fotografer");
  const team = board.photographers.find(item => sourceOf(item.id) === "tim") ?? null;
  const openEdit = (photographer: AdminPhotographer | null) => { setProblems({}); setSheet({ type: "edit", photographer }); };
  return <SheetError.Provider value={message?.tone === "error" ? message.text : null}><div className={css.page}>
    <PageHeader crumbs={crumbs} title={title} subtitle="Foto dari fotografer luar dan dari Tim WAM (panitia dan intern), masing-masing di tab sendiri di Galeri aplikasi."
      actions={<ConsoleButton variant="primary" icon={<Plus size={18} aria-hidden />} disabled={!migrated} onClick={() => openEdit(null)}>Tambah fotografer</ConsoleButton>} />
    {!migrated && <Waiting what="Fotografer" />}
    {migrated && !storageReady && <Notice tone="warning">Penyimpanan foto belum disiapkan, jadi fotografer belum bisa mengunggah. Hubungi tim CoE.</Notice>}
    <MessageLine message={message} />

    <section aria-labelledby="fg-luar" className={css.page}>
    <div><h2 id="fg-luar" className={own.part}>Fotografer</h2><p className={css.itemSub}>Dari luar, mengunggah lewat tautan tanpa akun WAM. Satu tautan cukup untuk semua fotografer.</p></div>
    {photographers.length ? <ul className={own.list} aria-label="Daftar fotografer">
      {photographers.map(photographer => <li key={photographer.id} className={`${css.item} ${photographer.status !== "aktif" ? css.itemDraft : ""}`}>
        <div className={css.itemHead}>
          <div>
            <h3 className={css.itemTitle}>{photographer.name}</h3>
            <p className={css.itemSub}>{photographer.studio ?? "Tanpa nama studio"}</p>
          </div>
          <div className={css.actions}>
            <button type="button" className={css.iconButton} onClick={() => openEdit(photographer)} disabled={busy !== null} aria-label={`Ubah ${photographer.name}`} title="Ubah"><Pencil size={18} aria-hidden /></button>
          </div>
        </div>
        <div className={css.chips}>
          <Pill tone={photographerStatusTone[photographer.status]}>{photographerStatusWords[photographer.status]}</Pill>
          <Pill tone="blue">{photographer.photos.toLocaleString("id-ID")} foto</Pill>
          {photographer.hiddenPhotos > 0 && <Pill tone="warn">{photographer.hiddenPhotos.toLocaleString("id-ID")} disembunyikan</Pill>}
          <Pill>{photographer.albums.length} album</Pill>
        </div>
        <dl className={own.facts}>
          <div><dt>Tautan</dt><dd>…{photographer.tokenHint} · dibuat {adminWhen(photographer.tokenMadeAt)}</dd></div>
          <div><dt>Berlaku sampai</dt><dd>{photographer.expiresAt ? adminWhen(photographer.expiresAt) : "Tanpa batas waktu"}</dd></div>
          <div><dt>Unggahan terakhir</dt><dd>{photographer.lastUploadAt ? adminWhen(photographer.lastUploadAt) : "Belum ada"}</dd></div>
        </dl>
        <AlbumChips of={photographer} />
        <div className={own.footer}>
          {photographer.status === "aktif" && <ConsoleButton variant="primary" icon={copied === photographer.id ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />} disabled={busy !== null} onClick={() => void copyLink(photographer)}>{copied === photographer.id ? "Tersalin" : "Salin tautan"}</ConsoleButton>}
          <ConsoleButtonLink href={mainWamAdminPath.photographer(photographer.id)} icon={<Images size={18} aria-hidden />}>Kelola foto</ConsoleButtonLink>
          <ConsoleButton icon={<KeyRound size={18} aria-hidden />} disabled={busy !== null} onClick={() => void renew(photographer)}>{busy === `tautan-${photographer.id}` ? "Membuat…" : "Tautan baru"}</ConsoleButton>
          {photographer.status !== "dicabut" && <ConsoleButton disabled={busy !== null} onClick={() => void revoke(photographer)}>Cabut tautan</ConsoleButton>}
          {photographer.photos === 0 && <button type="button" className={`${css.textButton} ${css.dangerButton}`} disabled={busy !== null} onClick={() => void remove(photographer)}><Trash2 size={16} aria-hidden />Hapus</button>}
        </div>
      </li>)}
    </ul> : <div className={css.empty}>
      <Camera size={24} aria-hidden />
      <h3>{migrated ? "Belum ada fotografer" : "Fotografer belum bisa diisi"}</h3>
      <p>{migrated ? "Tambah fotografer, lalu kirim tautan unggahnya. Tidak perlu akun WAM; tautannya bisa dicabut kapan saja." : "Halaman ini terbuka lagi setelah pembaruan sistem dijalankan."}</p>
      {migrated && <div className={css.emptyActions}><ConsoleButton variant="primary" icon={<Plus size={18} aria-hidden />} onClick={() => openEdit(null)}>Tambah fotografer</ConsoleButton></div>}
    </div>}
    </section>

    {migrated && <section aria-labelledby="fg-tim" className={`${css.page} ${own.second}`}>
      <div><h2 id="fg-tim" className={own.part}>{TEAM_NAME}</h2><p className={css.itemSub}>Panitia dan intern, mengunggah dari aplikasi dengan akun WAM masing-masing. Tidak memakai tautan.</p></div>
      {team ? <div className={`${css.item} ${team.revokedAt ? css.itemDraft : ""}`}>
        <div className={css.chips}>
          <Pill tone={team.revokedAt ? "neutral" : "ok"}>{team.revokedAt ? "Unggahan dihentikan" : "Unggahan dibuka"}</Pill>
          <Pill tone="blue">{team.photos.toLocaleString("id-ID")} foto</Pill>
          {team.hiddenPhotos > 0 && <Pill tone="warn">{team.hiddenPhotos.toLocaleString("id-ID")} disembunyikan</Pill>}
          <Pill>{team.albums.length} album</Pill>
        </div>
        <dl className={own.facts}><div><dt>Unggahan terakhir</dt><dd>{team.lastUploadAt ? adminWhen(team.lastUploadAt) : "Belum ada"}</dd></div></dl>
        <AlbumChips of={team} />
        <div className={own.footer}>
          <ConsoleButtonLink href={mainWamAdminPath.photographer(team.id)} icon={<Images size={18} aria-hidden />}>Kelola foto</ConsoleButtonLink>
          {team.revokedAt ? <ConsoleButton icon={<Play size={18} aria-hidden />} disabled={busy !== null} onClick={() => void openTeam(team)}>Buka unggahan lagi</ConsoleButton>
            : <ConsoleButton icon={<CirclePause size={18} aria-hidden />} disabled={busy !== null} onClick={() => void stopTeam(team)}>Hentikan unggahan</ConsoleButton>}
        </div>
      </div> : <div className={css.empty}><Images size={24} aria-hidden /><h3>Belum ada foto dari Tim WAM</h3><p>Muncul di sini begitu panitia atau intern mengunggah foto pertama dari aplikasi.</p></div>}
    </section>}

    {sheet?.type === "edit" && <PhotographerSheet photographer={sheet.photographer} problems={problems} busy={busy === "simpan"} onClose={() => setSheet(null)} onSave={input => void save(sheet.photographer, input)} />}
    {sheet?.type === "link" && <LinkSheet name={sheet.name} address={sheet.address} title={sheet.title} renewed={sheet.renewed} onClose={() => setSheet(null)} />}
    {confirmDialog}
  </div></SheetError.Provider>;
}

const wibShort = (day: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)).replace(".", "");

/** How many photos per album, the first eight. */
function AlbumChips({ of }: { of: AdminPhotographer }) {
  if (!of.albums.length) return null;
  return <ul className={own.albumChips} aria-label={`Album ${of.name}`}>
    {of.albums.slice(0, 8).map(album => <li key={album.id}><span>{album.title}{album.day ? ` · ${wibShort(album.day)}` : ""}</span><strong>{album.photos + album.hidden}</strong></li>)}
    {of.albums.length > 8 && <li><span>dan {of.albums.length - 8} album lain</span></li>}
  </ul>;
}

function PhotographerSheet({ photographer, problems, busy, onClose, onSave }: {
  photographer: AdminPhotographer | null; problems: Problems; busy: boolean; onClose: () => void; onSave: (input: { name: string; studio: string; expiresAt: string | null }) => void;
}) {
  const id = useId();
  const [name, setName] = useState(photographer?.name ?? "");
  const [studio, setStudio] = useState(photographer?.studio ?? "");
  const [expires, setExpires] = useState(toLocal(photographer?.expiresAt ?? null));
  return <Sheet title={photographer ? `Ubah ${photographer.name}` : "Tambah fotografer"} subtitle={photographer ? "Tautan unggahnya tidak berubah." : "Setelah disimpan, tautan unggahnya muncul untuk disalin."} busy={busy} onClose={onClose}
    onSubmit={() => onSave({ name, studio, expiresAt: fromLocal(expires) })}
    footer={<><ConsoleButton onClick={onClose} disabled={busy}>Batal</ConsoleButton><ConsoleButton type="submit" variant="primary" disabled={busy || !name.trim()}>{busy ? "Menyimpan…" : photographer ? "Simpan" : "Simpan dan buat tautan"}</ConsoleButton></>}>
    <div className={css.group}>
      <Field id={`${id}-name`} label="Nama fotografer" error={problems.name}>
        <input className="input" {...described(`${id}-name`, problems.name)} value={name} maxLength={80} autoComplete="off" onChange={event => setName(event.target.value)} />
      </Field>
      <Field id={`${id}-studio`} label="Studio atau nama usaha" optional error={problems.studio}>
        <input className="input" {...described(`${id}-studio`, problems.studio)} value={studio} maxLength={80} autoComplete="off" onChange={event => setStudio(event.target.value)} />
      </Field>
      <Field id={`${id}-expires`} label="Tautan berlaku sampai (WIB)" optional error={problems.expiresAt} hint="Kosongkan bila tidak dibatasi. Sesudah waktu ini fotografer tidak bisa mengunggah; fotonya tetap tampil.">
        <input className="input" type="datetime-local" {...described(`${id}-expires`, problems.expiresAt, true)} value={expires} onChange={event => setExpires(event.target.value)} />
      </Field>
    </div>
  </Sheet>;
}

/** The link, to copy: when it is made or replaced, and when the browser refused the clipboard. */
function LinkSheet({ name, address, title, renewed, onClose }: { name: string; address: string; title: string; renewed?: boolean; onClose: () => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(address); setCopied(true); }
    catch { input.current?.select(); document.execCommand?.("copy"); setCopied(true); }
  }
  return <Sheet title={title} subtitle={`Tautan unggah untuk ${name}`} onClose={onClose}
    footer={<ConsoleButton type="button" variant="primary" onClick={onClose}>Selesai</ConsoleButton>}>
    <div className={css.group}>
      <Notice tone="info">Salin dan kirim ke {name} lewat WhatsApp atau email. Tautannya bisa disalin lagi kapan saja dengan tombol Salin tautan di daftar.{renewed ? " Tautan lama sudah tidak berlaku." : ""}</Notice>
      <Field id={`${id}-link`} label="Tautan unggah">
        <input ref={input} id={`${id}-link`} className="input" readOnly value={address} onFocus={event => event.target.select()} aria-describedby={`${id}-note`} />
      </Field>
      <div className={own.linkActions}>
        <ConsoleButton variant="primary" icon={copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />} onClick={() => void copy()}>{copied ? "Tersalin" : "Salin tautan"}</ConsoleButton>
        <ConsoleButtonLink href={address} target="_blank" rel="noopener noreferrer" icon={<ExternalLink size={18} aria-hidden />}>Buka halamannya</ConsoleButtonLink>
      </div>
      <p id={`${id}-note`} className={css.small}>Siapa pun yang memegang tautan ini bisa mengunggah foto atas nama {name}. Cabut atau ganti tautannya bila bocor.</p>
    </div>
  </Sheet>;
}
