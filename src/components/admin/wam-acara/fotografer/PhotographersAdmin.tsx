"use client";

import { useId, useRef, useState } from "react";
import { Camera, Check, Copy, ExternalLink, Images, KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { ConsoleButton, ConsoleButtonLink, PageHeader, Pill, type Crumb } from "@/components/console";
import { Notice } from "@/components/ui";
import { adminRequest } from "@/components/admin/shared/api";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import { described, Field, MessageLine, problemsOf, useRun, Waiting, type Message, type Problems } from "@/components/admin/wam-acara/isi/fields";
import { Sheet, SheetError } from "@/components/admin/wam-acara/isi/Sheet";
import { adminWhen } from "@/lib/main-wam/modul/admin";
import { wibDate, wibTime } from "@/lib/main-wam/rundown";
import { photographerStatusWords, photographerStatusTone } from "@/lib/main-wam/fotografer/admin-words";
import { mainWamAdminApi, mainWamAdminPath } from "@/lib/routes";
import type { AdminFotografer, AdminPhotographer } from "@/lib/server/main-wam/fotografer/admin";
import css from "@/components/admin/wam-acara/isi/isi.module.css";
import own from "./fotografer-admin.module.css";

/*
 * Admin WAM 2026 → Fotografer: the outside photographers who may upload event photos, each with one private upload link. The link is
 * shown once, when it is made or replaced (only its hash is kept), so it is copied then. A link can be replaced (the old one stops at once),
 * revoked, or given an expiry. Photos and albums are managed on the photographer's own page.
 */

type SheetState = { type: "edit"; photographer: AdminPhotographer | null } | { type: "link"; name: string; address: string; renewed: boolean } | null;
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
      : previewSheet === "tautan" ? { type: "link", name: initial.photographers[0]?.name ?? "Rina Lensa", address: `https://wam.example/wam2026/fotografer/fg_${"x".repeat(43)}`, renewed: false } : null);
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
      setSheet({ type: "link", name: input.name, address: made.data!.address, renewed: false });
    }, error => { setProblems(problemsOf(error)); });
  }
  const [problems, setProblems] = useState<Problems>({});

  async function renew(photographer: AdminPhotographer) {
    if (!(await confirm({ title: `Buat tautan baru untuk ${photographer.name}?`, body: "Tautan lama langsung berhenti bekerja. Kirim tautan baru ke fotografer; foto yang sudah terkirim tetap ada.", confirmLabel: "Buat tautan baru" }))) return;
    await run(`tautan-${photographer.id}`, async () => {
      const made = await adminRequest<LinkAnswer>(mainWamAdminApi.photographerLink(photographer.id), { method: "POST", body: JSON.stringify({}) });
      await reload();
      setSheet({ type: "link", name: photographer.name, address: made.data!.address, renewed: true });
    });
  }
  async function revoke(photographer: AdminPhotographer) {
    if (!(await confirm({ title: `Cabut tautan ${photographer.name}?`, body: "Fotografer tidak bisa mengunggah lagi dengan tautan ini. Foto yang sudah terkirim tetap tampil di Galeri. Tautan baru bisa dibuat kapan saja.", confirmLabel: "Cabut tautan", danger: true }))) return;
    await run(`cabut-${photographer.id}`, async () => { const result = await adminRequest(mainWamAdminApi.photographerLink(photographer.id), { method: "DELETE" }); await reload(); return result.message; });
  }
  async function remove(photographer: AdminPhotographer) {
    if (!(await confirm({ title: `Hapus ${photographer.name}?`, body: "Fotografer ini dihapus dari daftar. Hanya bisa kalau tidak ada foto yang tersisa.", confirmLabel: "Hapus fotografer", danger: true }))) return;
    await run(`hapus-${photographer.id}`, async () => { const result = await adminRequest(mainWamAdminApi.photographer(photographer.id), { method: "DELETE" }); await reload(); return result.message; });
  }

  const photographers = board.photographers;
  const openEdit = (photographer: AdminPhotographer | null) => { setProblems({}); setSheet({ type: "edit", photographer }); };
  return <SheetError.Provider value={message?.tone === "error" ? message.text : null}><div className={css.page}>
    <PageHeader crumbs={crumbs} title={title} subtitle="Satu tautan cukup untuk semua fotografer, tanpa akun WAM. Fotonya langsung tampil di Galeri aplikasi, tab Acara, menurut tanggalnya."
      actions={<ConsoleButton variant="primary" icon={<Plus size={18} aria-hidden />} disabled={!migrated} onClick={() => openEdit(null)}>Tambah fotografer</ConsoleButton>} />
    {!migrated && <Waiting what="Fotografer" />}
    {migrated && !storageReady && <Notice tone="warning">Penyimpanan foto belum disiapkan, jadi fotografer belum bisa mengunggah. Hubungi tim CoE.</Notice>}
    <MessageLine message={message} />

    {photographers.length ? <ul className={own.list} aria-label="Daftar fotografer">
      {photographers.map(photographer => <li key={photographer.id} className={`${css.item} ${photographer.status !== "aktif" ? css.itemDraft : ""}`}>
        <div className={css.itemHead}>
          <div>
            <h2 className={css.itemTitle}>{photographer.name}</h2>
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
        {photographer.albums.length > 0 && <ul className={own.albumChips} aria-label={`Album ${photographer.name}`}>
          {photographer.albums.slice(0, 8).map(album => <li key={album.id}><span>{album.title}{album.day ? ` · ${wibShort(album.day)}` : ""}</span><strong>{album.photos + album.hidden}</strong></li>)}
          {photographer.albums.length > 8 && <li><span>dan {photographer.albums.length - 8} album lain</span></li>}
        </ul>}
        <div className={own.footer}>
          <ConsoleButtonLink variant="primary" href={mainWamAdminPath.photographer(photographer.id)} icon={<Images size={18} aria-hidden />}>Kelola foto</ConsoleButtonLink>
          <ConsoleButton icon={<KeyRound size={18} aria-hidden />} disabled={busy !== null} onClick={() => void renew(photographer)}>{busy === `tautan-${photographer.id}` ? "Membuat…" : "Tautan baru"}</ConsoleButton>
          {photographer.status !== "dicabut" && <ConsoleButton disabled={busy !== null} onClick={() => void revoke(photographer)}>Cabut tautan</ConsoleButton>}
          {photographer.photos === 0 && <button type="button" className={`${css.textButton} ${css.dangerButton}`} disabled={busy !== null} onClick={() => void remove(photographer)}><Trash2 size={16} aria-hidden />Hapus</button>}
        </div>
      </li>)}
    </ul> : <div className={css.empty}>
      <Camera size={24} aria-hidden />
      <h2>{migrated ? "Belum ada fotografer" : "Fotografer belum bisa diisi"}</h2>
      <p>{migrated ? "Tambah fotografer, lalu kirim tautan unggahnya. Tidak perlu akun WAM; tautannya bisa dicabut kapan saja." : "Halaman ini terbuka lagi setelah pembaruan sistem dijalankan."}</p>
      {migrated && <div className={css.emptyActions}><ConsoleButton variant="primary" icon={<Plus size={18} aria-hidden />} onClick={() => openEdit(null)}>Tambah fotografer</ConsoleButton></div>}
    </div>}

    {sheet?.type === "edit" && <PhotographerSheet photographer={sheet.photographer} problems={problems} busy={busy === "simpan"} onClose={() => setSheet(null)} onSave={input => void save(sheet.photographer, input)} />}
    {sheet?.type === "link" && <LinkSheet name={sheet.name} address={sheet.address} renewed={sheet.renewed} onClose={() => setSheet(null)} />}
    {confirmDialog}
  </div></SheetError.Provider>;
}

const wibShort = (day: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)).replace(".", "");

function PhotographerSheet({ photographer, problems, busy, onClose, onSave }: {
  photographer: AdminPhotographer | null; problems: Problems; busy: boolean; onClose: () => void; onSave: (input: { name: string; studio: string; expiresAt: string | null }) => void;
}) {
  const id = useId();
  const [name, setName] = useState(photographer?.name ?? "");
  const [studio, setStudio] = useState(photographer?.studio ?? "");
  const [expires, setExpires] = useState(toLocal(photographer?.expiresAt ?? null));
  return <Sheet title={photographer ? `Ubah ${photographer.name}` : "Tambah fotografer"} subtitle={photographer ? "Tautan unggahnya tidak berubah." : "Setelah disimpan, tautan unggahnya muncul sekali untuk disalin."} busy={busy} onClose={onClose}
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

/** The link, once: copied from here (only its hash is kept). */
function LinkSheet({ name, address, renewed, onClose }: { name: string; address: string; renewed: boolean; onClose: () => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(address); setCopied(true); }
    catch { input.current?.select(); document.execCommand?.("copy"); setCopied(true); }
  }
  return <Sheet title={renewed ? "Tautan baru" : "Fotografer ditambahkan"} subtitle={`Tautan unggah untuk ${name}`} onClose={onClose}
    footer={<ConsoleButton type="button" variant="primary" onClick={onClose}>Sudah saya salin</ConsoleButton>}>
    <div className={css.group}>
      <Notice tone="warning">Tautan ini hanya ditampilkan sekali. Salin sekarang dan kirim ke {name} lewat WhatsApp atau email. {renewed ? "Tautan lama sudah tidak berlaku." : ""}</Notice>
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
