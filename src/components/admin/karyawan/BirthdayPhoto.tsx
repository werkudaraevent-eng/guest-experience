"use client";

import { useRef, useState } from "react";
import { ImageUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { cutOutPerson } from "@/components/admin/tv/cutout";
import { asWebp } from "@/components/admin/wam/PraWamTv";
import { putFile, putProblem } from "@/components/pra-wam/photoUpload";
import { employeesApi } from "@/lib/routes";
import css from "./birthday-photo.module.css";

const ACCEPT = "image/jpeg,image/png,image/webp";

/**
 * The photo on a person's birthday card on the TV (8 Dec 2026): pick one, the browser cuts the person from the background, and it is
 * kept for the card, which then uses it by itself on their birthday. The photo never goes through this site's server as a file: the
 * browser puts it in storage, and the server checks it before keeping it.
 */
export function BirthdayPhoto({ employeeId, has, cut, onChange }: { employeeId: string; has: boolean; cut: boolean; onChange?: (has: boolean, cut: boolean) => void }) {
  const [state, setState] = useState({ has, cut, version: 1 });
  const [busy, setBusy] = useState<"" | "unggah" | "hapus">("");
  const [note, setNote] = useState<{ tone: "ok" | "warn" | "error"; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const api = employeesApi(`${employeeId}/foto`);

  async function pick(file: File) {
    setBusy("unggah"); setNote(null);
    try {
      // The person is cut out here, in this browser, so they stand in front of the frame as on the card.
      const made = await cutOutPerson(file);
      const blob = await asWebp(made.file);
      const start = await adminRequest<{ key: string; uploadUrl: string }>(api, { method: "POST", body: JSON.stringify({ action: "start", size: blob.size }) });
      const problem = putProblem(await putFile(start.data!.uploadUrl, blob, "image/webp"));
      if (problem) throw new Error(problem);
      await adminRequest(api, { method: "POST", body: JSON.stringify({ action: "confirm", key: start.data!.key, size: blob.size, cut: made.cut }) });
      setState(now => ({ has: true, cut: made.cut, version: now.version + 1 }));
      onChange?.(true, made.cut);
      setNote(made.cut ? { tone: "ok", text: "Foto tersimpan. Orangnya sudah dipotong dari latarnya." } : { tone: "warn", text: `Foto tersimpan utuh, tanpa dipotong. ${made.problem ?? ""}`.trim() });
    } catch (error) { setNote({ tone: "error", text: errorMessage(error) }); }
    finally { setBusy(""); if (input.current) input.current.value = ""; }
  }

  async function remove() {
    setBusy("hapus"); setNote(null);
    try {
      await adminRequest(api, { method: "DELETE" });
      setState(now => ({ has: false, cut: false, version: now.version + 1 }));
      onChange?.(false, false);
      setNote({ tone: "ok", text: "Foto dihapus. Kartu ulang tahun tampil tanpa foto." });
    } catch (error) { setNote({ tone: "error", text: errorMessage(error) }); }
    finally { setBusy(""); }
  }

  return <div className={css.box}>
    <div className={css.preview} data-cut={state.has && state.cut ? "true" : undefined} aria-hidden={!state.has}>
      {/* eslint-disable-next-line @next/next/no-img-element -- an admin-only preview of a private photo, through this site */}
      {state.has ? <img src={`${api}?v=${state.version}`} alt="Foto ulang tahun" /> : <span>Belum ada foto</span>}
    </div>
    <div className={css.side}>
      <p className={css.hint}>Foto orangnya sendiri, tegak, wajah terlihat jelas. Latarnya dipotong otomatis. Dipakai di kartu ulang tahun di TV pada hari ulang tahunnya.</p>
      <div className={css.actions}>
        <input ref={input} type="file" accept={ACCEPT} hidden onChange={event => { const file = event.target.files?.[0]; if (file) void pick(file); }} />
        <Button type="button" variant="secondary" disabled={!!busy} onClick={() => input.current?.click()}><ImageUp size={16} aria-hidden="true" />{busy === "unggah" ? "Memproses..." : state.has ? "Ganti foto" : "Pilih foto"}</Button>
        {state.has && <Button type="button" variant="quiet" disabled={!!busy} onClick={() => void remove()}><Trash2 size={16} aria-hidden="true" />{busy === "hapus" ? "Menghapus..." : "Hapus"}</Button>}
      </div>
      {note && <p className={css.note} data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
    </div>
  </div>;
}
