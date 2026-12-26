"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { Button, ProgressBar, Sheet, Text, useToast } from "@/components/main-wam/ui";
import { useT } from "@/components/main-wam/i18n";
import { teamPhotoState, TEAM_PHOTO_MAX_CHANGES, type TeamPhotoView } from "@/lib/main-wam/kelompok-foto";
import { teamPicture } from "@/lib/main-wam/kelompok-gambar";
import { acceptPhotos } from "@/lib/pra-wam/photo";
import { mainWamApi } from "@/lib/routes";
import { failText, mwRequest, MwRequestError } from "../request";
import { prepareTeamPhoto, uploadTeamPhoto, type TeamPhotoTicket } from "./fotoUnggah";
import css from "./kelompok.module.css";

/** The photo at the top of the team card. While there is none: the team's standard picture, said to be that (or its name, for a kelompok without a picture). */
export function TeamPhotoFrame({ number, name, url }: { number: number; name: string; url: string | null }) {
  const t = useT();
  if (url) {
    // A private photo behind the app's redirect: a plain <img> (next/image would fetch it through the optimizer).
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={css.photo} src={url} alt={t("kelompokFoto.alt", { name })} width={1280} height={853} decoding="async" />;
  }
  const picture = teamPicture(number, "lebar");
  if (picture) {
    return <figure className={css.photoStandard}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={css.photo} src={picture} alt={t("kelompokFoto.standardAlt", { name })} width={1024} height={683} decoding="async" />
      <figcaption>{t("kelompokFoto.standard")}</figcaption>
    </figure>;
  }
  return <div className={css.photoEmpty} role="img" aria-label={t("kelompokFoto.empty")}>
    <span className={css.photoEmptyName} aria-hidden>{name}</span>
    <span className={css.photoEmptyNote} aria-hidden>{t("kelompokFoto.empty")}</span>
  </div>;
}

/** Under the team card: the change button with what is left, or plainly that the changes are used up (or wait). */
export function TeamPhotoControl({ name, photo, onChanged }: { name: string; photo: TeamPhotoView; onChanged: (photo: TeamPhotoView) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const state = teamPhotoState(photo);
  return <div className={css.photoControl}>
    {state.kind === "open" && <Button variant="secondary" size="m" icon={<Camera />} onClick={() => setOpen(true)}>{photo.url ? t("kelompokFoto.change") : t("kelompokFoto.add")}</Button>}
    <span className={css.photoLeft}>
      {state.kind === "open" ? t("kelompokFoto.left", { n: state.left })
        : state.kind === "used" ? t("kelompokFoto.used", { max: TEAM_PHOTO_MAX_CHANGES })
          : t("kelompokFoto.waiting")}
    </span>
    {state.kind === "open" && <TeamPhotoSheet open={open} onClose={() => setOpen(false)} name={name} left={state.left}
      onSaved={next => { onChanged(next); setOpen(false); }} />}
  </div>;
}

type Step = { kind: "idle" } | { kind: "picked" } | { kind: "busy"; text: string; share: number | null } | { kind: "error"; text: string };

/** Pick, preview, upload with progress. A refusal (409 at 2, a storage problem) stays in the sheet, in plain words. */
export function TeamPhotoSheet({ open, onClose, name, left, onSaved }: { open: boolean; onClose: () => void; name: string; left: number; onSaved: (photo: TeamPhotoView) => void }) {
  const t = useT();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [picked, setPicked] = useState<{ blob: Blob; url: string } | null>(null);
  const busy = step.kind === "busy";

  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked.url); }, [picked]);

  async function choose(file: File | undefined) {
    if (input.current) input.current.value = "";
    if (!file) return;
    setStep({ kind: "busy", text: t("kelompokFoto.preparing"), share: null });
    try {
      const blob = await prepareTeamPhoto(file);
      setPicked({ blob, url: URL.createObjectURL(blob) });
      setStep({ kind: "picked" });
    } catch (error) {
      setStep({ kind: "error", text: error instanceof Error && error.message ? error.message : failText(error) });
    }
  }

  async function save() {
    if (!picked) return;
    setStep({ kind: "busy", text: t("kelompokFoto.uploading", { pct: 0 }), share: 0 });
    try {
      const saved = await uploadTeamPhoto(picked.blob,
        async size => (await mwRequest<TeamPhotoTicket>(mainWamApi.teamPhotoStart, { method: "POST", json: { size } })).data,
        async body => (await mwRequest<TeamPhotoView>(mainWamApi.teamPhotoConfirm, { method: "POST", json: body })).data,
        share => setStep({ kind: "busy", text: share < 1 ? t("kelompokFoto.uploading", { pct: Math.round(share * 100) }) : t("kelompokFoto.saving"), share }));
      toast.show({ text: t("kelompokFoto.saved"), tone: "success" });
      setPicked(null);
      setStep({ kind: "idle" });
      onSaved(saved);
    } catch (error) {
      setStep({ kind: "error", text: error instanceof MwRequestError || !(error instanceof Error) || !error.message ? failText(error) : error.message });
    }
  }

  const pick = () => { setStep({ kind: "idle" }); input.current?.click(); };

  return <Sheet open={open} onClose={onClose} title={t("kelompokFoto.sheet.title")} subtitle={name} locked={busy}
    footer={picked
      ? <div className={css.photoActions}>
        <Button block icon={<ImagePlus />} loading={busy} loadingLabel={step.kind === "busy" ? step.text : undefined} onClick={() => void save()}>{t("kelompokFoto.sheet.save")}</Button>
        <Button block variant="text" disabled={busy} onClick={pick}>{t("kelompokFoto.sheet.pickOther")}</Button>
      </div>
      : <Button block icon={<Camera />} loading={busy} loadingLabel={step.kind === "busy" ? step.text : undefined} onClick={pick}>{t("kelompokFoto.sheet.pick")}</Button>}>
    <div className={css.sheet}>
      <Text variant="body" color="2">{t("kelompokFoto.sheet.lead", { max: TEAM_PHOTO_MAX_CHANGES })}</Text>
      {left === 1 && <Text variant="body-small">{t("kelompokFoto.sheet.last")}</Text>}
      {picked && <figure className={css.photoPreview}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={css.photo} src={picked.url} alt={t("kelompokFoto.sheet.preview")} />
      </figure>}
      {step.kind === "busy" && step.share !== null && <ProgressBar value={Math.round(step.share * 100)} label={step.text} thin />}
      <p className={css.photoStatus} role={step.kind === "error" ? "alert" : "status"}>{step.kind === "error" ? step.text : step.kind === "busy" && step.share === null ? step.text : ""}</p>
      <input ref={input} type="file" accept={acceptPhotos} className={css.fileInput} tabIndex={-1} aria-hidden onChange={event => void choose(event.target.files?.[0])} />
    </div>
  </Sheet>;
}
