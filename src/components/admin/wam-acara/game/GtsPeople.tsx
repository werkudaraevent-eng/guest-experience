"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { ImageOff, ImagePlus, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import type { GameAction, GameAdminData, GameSpot } from "@/lib/main-wam/admin/game-data";
import { CLUE_COUNT, CLUE_TEXT_MAX, CLUE_WORTH, cluesReady, writtenClues } from "@/lib/main-wam/gts-clue";
import { plainName } from "@/lib/main-wam/gts-nama";
import { mainWamAdminApi } from "@/lib/routes";
import css from "./game-admin.module.css";
import { gameRequest } from "./game-request";
import { shrinkPhoto, squarePhoto } from "./square-photo";

/** A photo on the form: `file` is not sent yet; `off`: the saved one goes when the person is saved. */
type Picture = { url: string | null; file?: File; off?: boolean };
type Draft = { id?: string; name: string; active: boolean; face: Picture; clues: (Picture & { text: string })[] };

const HINT = "Contoh: selalu datang paling pagi";
const draftOf = (spot?: GameSpot): Draft => ({
  id: spot?.id, name: spot?.name ?? "", active: spot?.active ?? true, face: { url: spot?.imageUrl ?? null },
  clues: Array.from({ length: CLUE_COUNT }, (_, index) => ({ text: spot?.clues[index]?.text ?? "", url: spot?.clues[index]?.imageUrl ?? null })),
});

/** What a line of the form is worth: the written clues count in order, and an empty line is skipped. */
function worthOf(clues: Draft["clues"], index: number): string {
  const before = writtenClues(clues.slice(0, index)).length;
  return clues[index].text.trim() || index === 0 ? `${CLUE_WORTH[before]} poin` : "boleh kosong";
}

/** The game new colleagues join: the one that asks for colleagues, else one that is still empty. */
export function personGame(data: Pick<GameAdminData, "spots" | "gtsSessions">) {
  const colleagues = new Set(data.spots.filter(spot => spot.category === "teman").map(spot => spot.id));
  const inside = (game: GameAdminData["gtsSessions"][number]) => [...game.levels, ...game.extras].flatMap(item => item.spotId ?? []);
  const game = data.gtsSessions.find(item => inside(item).some(id => colleagues.has(id))) ?? data.gtsSessions.findLast(item => !inside(item).length);
  return game ? { id: game.id, members: new Set(inside(game)), turns: game.levels.filter(level => level.spotId).length || game.levels.length } : null;
}

/**
 * The questions of Guess the Person (pemilik, 29 Des 2026: "di admin tidak ada buat tambah soalnya seperti item clue
 * dan foto nya"): one form per colleague with the name, the face and one to five clues, saved with one button.
 */
export function GtsPeople({ data, preview, busy, send, onSaved, onDelete }: {
  data: GameAdminData; preview: boolean; busy: boolean;
  send: (action: GameAction, done: string) => Promise<boolean>;
  onSaved: (data: GameAdminData) => void;
  onDelete: (spot: GameSpot) => void;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  /** Photos still being made smaller; saving waits, or they would be left behind. */
  const [reading, setReading] = useState(0);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState("");
  const card = useRef<HTMLDivElement>(null);
  const people = data.spots.filter(spot => spot.category === "teman");
  const game = personGame(data);
  const ready = people.filter(spot => spot.active && cluesReady(spot.clues) && game?.members.has(spot.id)).length;
  const need = 2 * (game?.turns ?? CLUE_COUNT);
  const off = busy || saving;

  /** Closes the form and says how it went at the top of the card, where Tambah orang waits for the next one. */
  const close = (text: string) => { setDraft(null); setDone(text); card.current?.scrollIntoView?.({ block: "start" }); };
  const open = (spot?: GameSpot) => { setProblem(""); setDone(""); setDraft(draftOf(spot)); };
  const patch = (change: Partial<Draft>) => setDraft(current => (current ? { ...current, ...change } : current));
  const patchClue = (index: number, change: Partial<Draft["clues"][number]>) =>
    setDraft(current => (current ? { ...current, clues: current.clues.map((clue, at) => (at === index ? { ...clue, ...change } : clue)) } : current));

  async function pick(event: ChangeEvent<HTMLInputElement>, resize: (file: File) => Promise<File>, keep: (picture: Picture) => void) {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked) return;
    setReading(count => count + 1);
    try {
      const file = await resize(picked);
      keep({ url: URL.createObjectURL(file), file, off: false });
    } finally { setReading(count => count - 1); }
  }

  /** Name and clues first, then each photo; what is saved stays saved, so pressing Simpan again sends only the rest. */
  async function save(current: Draft) {
    const name = current.name.trim();
    const wordless = current.clues.findIndex(clue => clue.url && !clue.text.trim());
    if (wordless >= 0) { setProblem(`Clue ${wordless + 1} punya foto tetapi belum ada tulisannya. Isi cluenya atau lepas fotonya.`); return; }
    if (preview) { close("Pratinjau: perubahan tidak disimpan."); return; }
    setSaving(true);
    setProblem("");
    const before = new Set(data.spots.map(spot => spot.id));
    const action: GameAction = {
      action: "spot_save", id: current.id, name, category: "teman", active: current.active, distractors: [],
      ...(data.bank ? { clues: current.clues.map(clue => clue.text.trim()) } : {}), ...(!current.id && game ? { gameId: game.id } : {}),
    };
    try {
      let answer = await gameRequest(mainWamAdminApi.game, action, "Belum tersimpan.");
      if (!answer.data) { setProblem(answer.message); return; }
      let page = answer.data;
      onSaved(page);
      const id = current.id ?? page.spots.find(spot => !before.has(spot.id) && spot.name === name)?.id;
      if (!id) { close(`${name} disimpan. Buka Ubah untuk menambahkan fotonya.`); return; }
      patch({ id });
      const step = async (what: string, url: string, body: object | FormData, done: () => void) => {
        answer = await gameRequest(url, body, `${what} belum tersimpan.`);
        if (!answer.data) { setProblem(`Nama dan clue sudah tersimpan. ${what}: ${answer.message} Tekan Simpan lagi untuk mengulang.`); return false; }
        page = answer.data;
        onSaved(page);
        done();
        return true;
      };
      const form = (fields: Record<string, string>, file: File) => { const body = new FormData(); for (const [key, value] of Object.entries({ id, ...fields })) body.set(key, value); body.set("file", file); return body; };
      if (current.face.file && !await step("Foto wajah", mainWamAdminApi.game, form({ kind: "spot" }, current.face.file), () => patch({ face: { url: current.face.url } }))) return;
      for (const [index, clue] of current.clues.entries()) {
        const what = `Foto clue ${index + 1}`;
        if (clue.file && !await step(what, mainWamAdminApi.gameClue, form({ clue: String(index + 1) }, clue.file), () => patchClue(index, { file: undefined }))) return;
        if (clue.off && !await step(what, mainWamAdminApi.game, { action: "clue_photo_remove", id, clue: index + 1 }, () => patchClue(index, { off: false }))) return;
      }
      const saved = page.spots.find(spot => spot.id === id);
      const missing = saved && !cluesReady(saved.clues);
      close(!current.active ? `${name} disimpan, tetapi tidak dimainkan.` : missing ? `${name} disimpan. Belum dimainkan karena belum punya clue.` : `${name} disimpan dan siap dimainkan.`);
    } finally {
      setSaving(false);
    }
  }

  const picker = (label: string, resize: (file: File) => Promise<File>, keep: (picture: Picture) => void) => (
    <label className={css.secondaryBtn} aria-disabled={off}>
      <ImagePlus size={16} aria-hidden /> {label}
      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={off} onChange={event => void pick(event, resize, keep)} />
    </label>
  );
  /* eslint-disable @next/next/no-img-element -- signed storage addresses and local previews */
  const face = (url: string | null, name: string, large = false) => url
    ? <img src={url} alt={name ? `Foto ${name}` : "Foto wajah"} className={large ? css.previewLarge : css.thumb} />
    : <span className={large ? css.previewEmpty : css.thumbEmpty} role="img" aria-label="Belum ada foto wajah"><ImageOff size={18} aria-hidden /></span>;

  return (
    <div className={`${css.card} ${css.people}`} ref={card}>
      <div className={css.cardHead}>
        <div>
          <h2 className={css.cardTitle}>Orang di Guess the Person ({people.length})</h2>
          <p className={css.cardSub}>
            {ready} orang siap dimainkan. {ready < need ? `Isi minimal ${need} orang supaya teman sebangku tidak mendapat orang yang sama.` : "Jumlahnya cukup supaya teman sebangku mendapat orang yang berbeda."}
          </p>
        </div>
        <button type="button" className={css.primaryBtn} disabled={off || Boolean(draft)} onClick={() => open()}><Plus size={16} aria-hidden /> Tambah orang</button>
      </div>

      {done && <div className={css.statusNote} role="status">{done}</div>}

      {draft && (
        <form className={css.editPanel} aria-label={draft.id ? `Ubah ${draft.name}` : "Orang baru"} onSubmit={event => { event.preventDefault(); void save(draft); }}>
          <h3 className={css.cardTitle}>{draft.id ? "Ubah orang" : "Orang baru"}</h3>
          <div className={css.personHead}>
            {face(draft.face.url, draft.name, true)}
            <div className={css.personFields}>
              <label className={css.field}>
                Nama lengkap
                <input className={css.input} value={draft.name} maxLength={80} list="gts-nama-peserta" disabled={off} onChange={event => patch({ name: event.target.value })} placeholder="Ketik, lalu pilih dari daftar peserta" />
              </label>
              <datalist id="gts-nama-peserta">{data.wlm.map(person => <option key={person.employeeId} value={person.name}>{person.group}</option>)}</datalist>
              {picker(draft.face.url ? "Ganti foto wajah" : "Pilih foto wajah", squarePhoto, face => patch({ face }))}
              <span className={css.subText}>Boleh kosong. Tampil sesudah peserta selesai menebak, dipotong persegi.</span>
            </div>
          </div>
          <fieldset className={css.clues}>
            <legend>Clue, 1 sampai 5, dari yang paling sulit</legend>
            {!data.bank && <p className={css.subText}>Clue menunggu pembaruan database.</p>}
            {draft.clues.map((clue, index) => (
              <div key={index} className={css.clueRow}>
                <label className={css.field}>
                  Clue {index + 1} ({worthOf(draft.clues, index)})
                  <input className={css.input} value={clue.text} maxLength={CLUE_TEXT_MAX} disabled={off || !data.bank} onChange={event => patchClue(index, { text: event.target.value })} placeholder={index === 0 ? HINT : undefined} />
                </label>
                {clue.url && <img src={clue.url} alt={`Foto clue ${index + 1}`} className={css.thumb} />}
                {data.bank && picker(`${clue.url ? "Ganti foto" : "Foto"} clue ${index + 1}`, shrinkPhoto, picture => patchClue(index, picture))}
                {clue.url && <button type="button" className={css.dangerBtn} disabled={off} aria-label={`Lepas foto clue ${index + 1}`} onClick={() => patchClue(index, { url: null, file: undefined, off: Boolean(draft.id) })}><Trash2 size={14} aria-hidden /></button>}
              </div>
            ))}
            <p className={css.subText}>Isi seperlunya, yang kosong dilewati. Foto clue boleh kosong. Jangan pakai foto yang memperlihatkan wajah atau nama.</p>
          </fieldset>
          <label className={css.checkRow}>
            <input type="checkbox" checked={draft.active} disabled={off} onChange={event => patch({ active: event.target.checked })} />
            Dimainkan di game
          </label>
          {problem && <div className={css.errorNote} role="alert">{problem}</div>}
          <div className={css.actionRow}>
            <button type="submit" className={css.primaryBtn} disabled={off || reading > 0 || !plainName(draft.name)}>{saving ? "Menyimpan..." : reading ? "Menyiapkan foto..." : "Simpan orang"}</button>
            <button type="button" className={css.secondaryBtn} disabled={saving || reading > 0} onClick={() => setDraft(null)}>Batal</button>
          </div>
        </form>
      )}

      {people.length === 0 ? !draft && (
        <div className={css.empty}><UserRound size={28} aria-hidden /><strong>Belum ada orang</strong><span>Tekan Tambah orang, lalu isi nama dan minimal satu clue. Foto boleh kosong.</span></div>
      ) : (
        <div className={css.tableWrap}>
          <table className={css.table}>
            <thead><tr><th>Orang</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {people.map(spot => {
                const count = writtenClues(spot.clues).length;
                const outside = game && !game.members.has(spot.id);
                return (
                  <tr key={spot.id}>
                    <td><div className={css.thumbCell}>{face(spot.imageUrl, spot.name)}<span className={css.bold}>{spot.name}</span></div></td>
                    <td>
                      {!spot.active ? <span className={css.pillNeutral}>Tidak dimainkan</span>
                        : !count ? <><span className={css.pillWarn}>Belum lengkap</span><div className={css.subText}>Belum punya clue</div></>
                          : outside ? <span className={css.pillWarn}>Belum masuk game</span>
                            : <><span className={css.pillOk}>Siap dimainkan</span><div className={css.subText}>{count} clue</div></>}
                    </td>
                    <td>
                      <div className={css.actionRow}>
                        {outside && spot.active && (
                          <button type="button" className={css.secondaryBtn} disabled={off || Boolean(draft)} aria-label={`Masukkan ${spot.name} ke game`}
                            onClick={() => void send({ action: "spot_save", id: spot.id, name: spot.name, category: "teman", active: true, distractors: [], gameId: game.id }, `${spot.name} masuk ke Guess the Person.`)}>
                            <Plus size={14} aria-hidden /> Masukkan
                          </button>
                        )}
                        <button type="button" className={css.secondaryBtn} disabled={off || Boolean(draft)} aria-label={`Ubah ${spot.name}`} onClick={() => open(spot)}><Pencil size={14} aria-hidden /> Ubah</button>
                        <button type="button" className={css.dangerBtn} disabled={off || Boolean(draft)} aria-label={`Hapus ${spot.name}`} onClick={() => { setDone(""); onDelete(spot); }}><Trash2 size={14} aria-hidden /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
