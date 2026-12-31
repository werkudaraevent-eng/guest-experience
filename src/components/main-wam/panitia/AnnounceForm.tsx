"use client";

import { useMemo, useState } from "react";
import { BellOff, Building2, Clock, ListChecks, Megaphone, Send, ShieldCheck, Smartphone, Trash2, UserCheck, UserPlus, Users } from "lucide-react";
import { ScreenContent, ScreenSection } from "@/components/main-wam/shell";
import { useT } from "@/components/main-wam/i18n";
import { ActionBar, Banner, Button, ConfirmDialog, FilterChip, IconBox, List, ListRow, Pill, SectionHeader, Sheet, SwitchRow, Text, TextField, useToast, type IconProp } from "@/components/main-wam/ui";
import { clockMinutes, dayClock, formatMinutes, parseClock } from "@/lib/main-wam/panitia/format";
import { audiencePeople, reachOf, sortPeople, type DeliveryResult } from "@/lib/main-wam/panitia/recipients";
import { NAME_SLOT, hasNameSlot, namedNote, namelessNote, noteHasName, withoutName } from "@/lib/name-slot";
import { ANNOUNCE_BODY_MAX, ANNOUNCE_TITLE_MAX, announceSchema, type AnnounceInput } from "@/lib/main-wam/panitia/schemas";
import { wibDate, wibInstant } from "@/lib/main-wam/rundown";
import { mainWamPath } from "@/lib/routes";
import type { AnnounceData, SentAnnouncement } from "@/lib/server/main-wam/panitia/announce";
import { errorText, PanitiaError, usePanitiaApi } from "./api";
import { CheckboxRow } from "./parts";
import { checkChoice, ChoiceFields, ClosesField, defaultChoiceDraft, type ChoiceErrors } from "./ChoiceFields";
import type { ChoiceInput } from "@/lib/main-wam/pilihan";
import { RecipientPicker, asCandidate } from "./RecipientPicker";
import { Person } from "@/components/main-wam/momen/EditorTagSheet";
import css from "./panitia.module.css";
import own from "./announce.module.css";

type AudienceType = AnnounceInput["audience"]["type"];
const DAY = 86_400_000;

/** The default "Sampai": four hours on, up to the next half hour. */
export function defaultPinTime(now: Date): string {
  const minutes = clockMinutes(now.toISOString()) + 240;
  return formatMinutes(Math.ceil(minutes / 30) * 30 % (24 * 60));
}
/** "15.00" typed today → the next 15.00 after now (tomorrow when it has passed today). */
export function pinInstant(typed: string, now: Date): { iso: string; tomorrow: boolean } | null {
  const minutes = parseClock(typed);
  if (minutes === null) return null;
  const today = new Date(wibInstant(wibDate(now.toISOString()), formatMinutes(minutes).replace(".", ":")));
  const tomorrow = today.getTime() <= now.getTime();
  return { iso: new Date(today.getTime() + (tomorrow ? DAY : 0)).toISOString(), tomorrow };
}

/** Dev-preview only: the screen in a given state (a type of audience, chosen people, a sheet open, a result shown). */
export type AnnouncePreview = {
  type?: AudienceType;
  chosen?: string[];
  open?: "pilih" | "siapa" | "hasil";
  query?: string;
  title?: string;
  body?: string;
  result?: { count: number; delivery: DeliveryResult | null; choice?: boolean };
};

/**
 * K06 Kirim pengumuman: Judul (60), Isi (300), Penerima (Semua · N orang, Departemen tertentu,
 * Panitia saja, Pilih orang), a reach line ("Menjangkau N orang · M dengan notifikasi HP aktif · K
 * hanya di lonceng", with "Lihat siapa"), "Sematkan di Beranda" until a time, "Kirim tes ke saya" (a
 * push to the panitia's own phones only), "Sebut nama" (puts "{nama}" in front of the title or the text;
 * each recipient reads their own nama panggilan there, with an example under it), and Kirim, which asks "Kirim ke N orang?" first (it cannot
 * be taken back) and then says what reached the phones: "Terkirim ke N perangkat · gagal M · tanpa
 * perangkat K". Under it, what panitia sent lately and by whom ("dikirim Dimas · 10.28"): a sent one
 * can be taken off Beranda or removed. KONTRAK §9 #45.
 */
export function AnnounceForm({ migrated, counts, sent: initialSent, people, me, now: nowIso, preview }: AnnounceData & { now: string; preview?: AnnouncePreview }) {
  const api = usePanitiaApi();
  const toast = useToast();
  const t = useT();
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const [title, setTitle] = useState(preview?.title ?? "");
  const [body, setBody] = useState(preview?.body ?? "");
  const [type, setType] = useState<AudienceType>(preview?.type ?? "semua");
  const [departments, setDepartments] = useState<Set<string>>(new Set());
  const [chosen, setChosen] = useState<string[]>(preview?.chosen ?? []);
  const [picker, setPicker] = useState<"departemen" | "orang" | null>(preview?.open === "pilih" ? "orang" : null);
  const [who, setWho] = useState<string[] | null>(preview?.open === "siapa" ? people.filter(person => !person.phone).map(person => person.id) : null);
  const [result, setResult] = useState<{ count: number; delivery: DeliveryResult | null; choice?: boolean } | null>(preview?.open === "hasil" ? preview.result ?? null : null);
  const [pin, setPin] = useState(false);
  const [until, setUntil] = useState(() => defaultPinTime(now));
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Pilihan peserta (21c): an optional choice sent with the announcement, and its errors per field.
  const [draft, setDraft] = useState(() => defaultChoiceDraft(now));
  const [choiceErrors, setChoiceErrors] = useState<ChoiceErrors>({});
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sent, setSent] = useState(initialSent);
  const [opened, setOpened] = useState<SentAnnouncement | null>(null);
  const [removing, setRemoving] = useState(false);
  const [working, setWorking] = useState(false);

  const byId = useMemo(() => new Map(people.map(person => [person.id, person])), [people]);
  const choice = type === "departemen" ? { type, departments } as const : type === "orang" ? { type, ids: chosen } as const : { type } as const;
  const audience = useMemo(() => audiencePeople(people, choice), [people, type, departments, chosen]); // eslint-disable-line react-hooks/exhaustive-deps -- `choice` is built from these three
  const reach = reachOf(audience);
  const pinAt = pin ? pinInstant(until, now) : null;
  // Sebut nama: the example reads as the first recipient sees it (the panitia's own name while nobody is chosen).
  const example = noteHasName({ title, body }) ? { name: sortPeople(audience)[0]?.name ?? me } : null;
  const names = (ids: readonly string[]) => sortPeople(ids.flatMap(id => byId.get(id) ?? []));

  function toggleName(field: "title" | "body") {
    // The text keeps the case it was typed in, so the body opens with a sentence of its own.
    const [text, set, max, opening] = field === "title" ? [title, setTitle, ANNOUNCE_TITLE_MAX, `${NAME_SLOT}, `] as const : [body, setBody, ANNOUNCE_BODY_MAX, `Halo ${NAME_SLOT}. `] as const;
    const rest = text.startsWith(opening) ? text.slice(opening.length) : text;
    const next = hasNameSlot(rest) ? withoutName(rest) : rest === text ? opening + text.trimStart() : rest;
    const fits = Array.from(next).length <= max;
    if (fits) set(next);
    setErrors(current => ({ ...current, [field]: fits ? "" : t("announce.name.full") }));
  }

  function input(): { value: AnnounceInput; choice: ChoiceInput | null } | null {
    const audienceInput = type === "departemen" ? { type, departments: [...departments] } : type === "orang" ? { type, ids: chosen } : { type };
    const found: Record<string, string> = {};
    if (pin && !pinAt) found.until = t("announce.untilError");
    const parsed = announceSchema.safeParse({ title, body, audience: audienceInput, pinnedUntil: pinAt?.iso ?? null });
    if (!parsed.success) for (const issue of parsed.error.issues) {
      const key = issue.path[0] === "audience" ? "audience" : String(issue.path[0]);
      found[key] ??= issue.message;
    }
    if (!found.audience && type !== "semua" && reach.total === 0) found.audience = t("announce.noRecipients");
    // The closing time is checked against the later of the page's clock and the phone's (the form may stay open a while).
    const checked = checkChoice(draft, new Date(Math.max(Date.now(), now.getTime())), t("announce.untilError"));
    setErrors(found);
    setChoiceErrors(checked.errors);
    const choiceFailed = draft.mode !== "tanpa" && !checked.choice;
    if (Object.keys(found).length || choiceFailed) {
      if (found.title) document.getElementById("mw-judul")?.focus();
      return null;
    }
    return parsed.success ? { value: parsed.data, choice: checked.choice } : null;
  }

  async function send() {
    const checked = input();
    if (!checked || sending) return;
    const { value, choice } = checked;
    setSending(true);
    try {
      const answer = await api.announce(choice ? { ...value, choice } : value);
      setConfirming(false);
      // What it just reached stays on the line of the sent list for this session (no column stores it).
      setSent(current => [{ id: answer.id, ...namelessNote({ title: value.title, body: value.body }), at: new Date().toISOString(), by: me ?? null, audience: answer.audience, pinnedUntil: value.pinnedUntil, ...(answer.delivery ? { delivery: answer.delivery } : {}) }, ...current]);
      setResult({ count: answer.count, delivery: answer.delivery, choice: !!choice });
      setTitle(""); setBody(""); setPin(false); setType("semua"); setChosen([]); setDepartments(new Set()); setErrors({});
      setDraft(defaultChoiceDraft(now)); setChoiceErrors({});
    } catch (error) {
      setConfirming(false);
      if (error instanceof PanitiaError && error.fieldErrors?.pinnedUntil) setErrors({ until: error.fieldErrors.pinnedUntil[0] });
      else if (error instanceof PanitiaError && error.fieldErrors?.choice) setChoiceErrors({ options: error.fieldErrors.choice[0] });
      else toast.show({ text: errorText(error), tone: "error" });
    } finally { setSending(false); }
  }

  async function sendTest() {
    if (testing) return;
    const wrong = announceSchema.shape.title.safeParse(title).error?.issues[0]?.message;
    if (wrong) { setErrors(current => ({ ...current, title: wrong })); document.getElementById("mw-judul")?.focus(); return; }
    setTesting(true);
    try {
      const answer = await api.announceTest({ title: title.trim(), body: body.trim() });
      toast.show(answer.sent ? { text: t("announce.test.ok", { n: answer.sent }), tone: "success" } : { text: t("announce.test.fail"), tone: "error" });
    } catch (error) {
      toast.show({ text: errorText(error), tone: "error" });
    } finally { setTesting(false); }
  }

  async function act(kind: "unpin" | "remove") {
    if (!opened || working) return;
    setWorking(true);
    try {
      if (kind === "unpin") {
        await api.unpin(opened.id);
        setSent(current => current.map(item => item.id === opened.id ? { ...item, pinnedUntil: null } : item));
        toast.show({ text: t("announce.unpinned"), tone: "success" });
      } else {
        await api.removeAnnouncement(opened.id);
        setSent(current => current.filter(item => item.id !== opened.id));
        toast.show({ text: t("announce.deleted"), tone: "success" });
      }
      setOpened(null);
      setRemoving(false);
      api.refresh();
    } catch (error) {
      toast.show({ text: errorText(error), tone: "error" });
    } finally { setWorking(false); }
  }

  const options: { value: AudienceType; icon: IconProp; title: string; sub?: string }[] = [
    { value: "semua", icon: Users, title: t("announce.opt.all", { n: counts.semua }) },
    { value: "departemen", icon: Building2, title: t("announce.opt.departments"), sub: type === "departemen" && departments.size ? `${[...departments].join(", ")} · ${t("announce.people", { n: reach.total })}` : undefined },
    { value: "panitia", icon: ShieldCheck, title: t("announce.opt.panitia"), sub: type === "panitia" ? t("announce.people", { n: counts.panitia }) : undefined },
    { value: "orang", icon: UserCheck, title: t("announce.opt.pick"), sub: type === "orang" && chosen.length ? t("announce.opt.pickSub", { n: chosen.length }) : undefined },
  ];
  const choose = (value: AudienceType) => {
    setType(value);
    setErrors(current => ({ ...current, audience: "" }));
    if (value === "departemen" || value === "orang") setPicker(value);
  };
  const pinned = (item: SentAnnouncement) => !!item.pinnedUntil && Date.parse(item.pinnedUntil) > now.getTime();
  const line = (delivery: DeliveryResult) => t("announce.result.line", { sent: delivery.sent, failed: delivery.failed, none: delivery.withoutPhone.length });
  const delivery = result?.delivery ?? null;

  return <>
    <ScreenContent>
      {!migrated && <Banner tone="info" title={t("announce.waiting.title")}>{t("announce.waiting.body")}</Banner>}
      <TextField id="mw-judul" label={t("announce.title")} value={title} onChange={event => { setTitle(event.target.value); setErrors(current => ({ ...current, title: "" })); }}
        showCount countMax={ANNOUNCE_TITLE_MAX} maxLength={ANNOUNCE_TITLE_MAX} error={errors.title || undefined} autoComplete="off" enterKeyHint="next" />
      <TextField multiline rows={4} label={t("announce.body")} value={body} onChange={event => { setBody(event.target.value); setErrors(current => ({ ...current, body: "" })); }} showCount countMax={ANNOUNCE_BODY_MAX} maxLength={ANNOUNCE_BODY_MAX} error={errors.body || undefined} />
      <div className={own.nameRow} role="group" aria-labelledby="mw-sebut-nama">
        <span id="mw-sebut-nama" className={own.fieldLabel}>{t("announce.name")}</span>
        <div className={own.nameChips}>
          <FilterChip icon={hasNameSlot(title) ? undefined : UserPlus} selected={hasNameSlot(title)} onClick={() => toggleName("title")}>{t("announce.name.title")}</FilterChip>
          <FilterChip icon={hasNameSlot(body) ? undefined : UserPlus} selected={hasNameSlot(body)} onClick={() => toggleName("body")}>{t("announce.name.body")}</FilterChip>
        </div>
        {example
          ? <div className={own.example}>
            <span className={own.hint}>{t("announce.name.example", { name: example.name })}</span>
            <b>{namedNote({ title, body }, example.name).title.trim() || t("announce.fallbackTitle")}</b>
            {body.trim() && <span className={own.exampleBody}>{namedNote({ title, body }, example.name).body.trim()}</span>}
            <span className={own.hint}>{t("announce.name.each", { slot: NAME_SLOT })}</span>
          </div>
          : <p className={own.hint}>{t("announce.name.hint")}</p>}
      </div>
      <ChoiceFields draft={draft} errors={choiceErrors} onChange={next => { setDraft(next); setChoiceErrors({}); }} />
      <fieldset className={css.radios} aria-describedby={errors.audience ? "mw-penerima-galat" : undefined}>
        <legend>{t("announce.audience")}</legend>
        {options.map(option => <label key={option.value} className={css.radio}>
          <input className={css.radioInput} type="radio" name="penerima" value={option.value} checked={type === option.value} onChange={() => choose(option.value)}
            onClick={() => { if (type === option.value && (option.value === "departemen" || option.value === "orang")) setPicker(option.value); }} />
          <IconBox icon={option.icon} />
          <span className={css.radioText}><span className={css.radioTitle}>{option.title}</span>{option.sub && <span className={css.radioSub}>{option.sub}</span>}</span>
          <span className={css.radioMark} aria-hidden />
        </label>)}
        {errors.audience && <p id="mw-penerima-galat" className={css.errorText} role="alert">{errors.audience}</p>}
      </fieldset>
      {reach.total > 0 && <p className={own.reach} role="status">
        <Smartphone aria-hidden />
        <span className={own.reachText}>{t("announce.reach", { n: reach.total, m: reach.withPhone, k: reach.bellOnly })}</span>
        {reach.bellOnly > 0 && <button type="button" className={own.look} onClick={() => setWho(audience.filter(person => !person.phone).map(person => person.id))}>{t("announce.reach.look")}</button>}
      </p>}
      {type === "orang" && chosen.length > 0 && <Button variant="secondary" icon={<UserCheck />} onClick={() => setPicker("orang")}>{t("announce.pick.title")} · {t("announce.pick.count", { n: chosen.length })}</Button>}
      <div className={css.pin}>
        <SwitchRow title={t("announce.pin")} checked={pin} onChange={setPin} />
        {pin && <TextField className={css.half} label={t("announce.until")} icon={<Clock />} inputMode="decimal" autoComplete="off" value={until}
          onChange={event => { setUntil(event.target.value); setErrors(current => ({ ...current, until: "" })); }}
          onBlur={() => { const minutes = parseClock(until); if (minutes !== null) setUntil(formatMinutes(minutes)); }}
          error={errors.until || undefined} help={!errors.until && pinAt?.tomorrow ? t("announce.tomorrow") : undefined} />}
      </div>
      {draft.mode !== "tanpa" && <ClosesField draft={draft} now={now} error={choiceErrors.closes} onChange={next => { setDraft(next); setChoiceErrors(current => ({ ...current, closes: undefined })); }} />}
      <div className={own.testRow}>
        <Button variant="secondary" icon={<Smartphone />} loading={testing} loadingLabel={t("announce.test.busy")} onClick={sendTest}>{t("announce.test")}</Button>
        <p className={own.hint}>{t("announce.test.hint")}</p>
      </div>

      {sent.length > 0 && <ScreenSection label={t("announce.sent")}>
        <SectionHeader title={t("announce.sent")} />
        <List>
          {sent.map(item => <ListRow key={item.id} icon={<Megaphone />} title={item.title} onClick={() => setOpened(item)}
            sub={<>{[item.by ? t("announce.by", { name: item.by }) : t("announce.byNone"), dayClock(item.at, now)].join(" · ")}{item.delivery && <span className={own.deliveryLine}>{item.delivery.ready ? line(item.delivery) : t("announce.result.notReady")}</span>}</>}
            trailing={pinned(item) ? <Pill tone="primary">{t("announce.pinned")}</Pill> : undefined} />)}
        </List>
      </ScreenSection>}
    </ScreenContent>

    <ActionBar><Button block icon={<Send />} onClick={() => { if (input()) setConfirming(true); }} disabled={!migrated}>{t("announce.send")}</Button></ActionBar>

    <ConfirmDialog open={confirming} onCancel={() => setConfirming(false)} onConfirm={send} busy={sending} busyLabel={t("announce.sending")}
      title={t("announce.confirm.title", { n: reach.total })}
      body={<>{t("announce.confirm.body")}{reach.total > 0 && <> {t("announce.confirm.reach", { m: reach.withPhone, k: reach.bellOnly })}</>}</>} confirmLabel={t("announce.send")} />

    <Sheet open={picker === "departemen"} onClose={() => setPicker(null)} title={t("announce.deptTitle")} flush
      footer={<Button block onClick={() => setPicker(null)}>{t("announce.done")}</Button>}>
      {picker === "departemen" && <List plain inset={16} label={t("announce.deptList")}>
        {counts.departments.map(item => <CheckboxRow key={item.name} title={item.name} sub={t("announce.people", { n: item.count })} checked={departments.has(item.name)}
          onToggle={() => setDepartments(current => { const next = new Set(current); if (next.has(item.name)) next.delete(item.name); else next.add(item.name); return next; })} />)}
      </List>}
    </Sheet>

    <RecipientPicker open={picker === "orang"} onClose={() => setPicker(null)} people={people} chosen={chosen} onChange={next => { setChosen(next); setErrors(current => ({ ...current, audience: "" })); }} initialQuery={preview?.query} />

    <Sheet open={who !== null} onClose={() => setWho(null)} title={t("announce.who.title")} subtitle={t("announce.who.sub")}
      footer={<Button block onClick={() => setWho(null)}>{t("announce.done")}</Button>}>
      {who && (who.length > 0
        ? <ul className={own.names} aria-label={t("announce.who.list")}>
          {names(who).map(person => <li key={person.id}>
            <Person person={asCandidate(person)} size={40} />
            <span className={own.personText}><b>{person.name}</b><small>{person.department || "–"}</small></span>
            {person.bod && <span className={own.bod}>{t("announce.pick.bod")}</span>}
          </li>)}
        </ul>
        : <p className={own.none} role="status">{t("announce.who.none")}</p>)}
    </Sheet>

    <Sheet open={result !== null && who === null} onClose={() => setResult(null)} title={t("announce.result.title")}
      footer={<>
        {result?.choice && <Button block variant="secondary" icon={<ListChecks />} onClick={() => { setResult(null); api.navigate(mainWamPath.choicesManage); }}>{t("announce.result.choices")}</Button>}
        <Button block onClick={() => { setResult(null); api.navigate(mainWamPath.committee); }}>{t("announce.result.close")}</Button>
      </>}>
      {result && <div className={own.stack}>
        <ul className={own.facts}>
          <li className={own.fact}><b>{result.count}</b><span>{t("announce.result.bell", { n: result.count })}</span></li>
          {delivery?.ready && <li className={own.fact}><b>{delivery.sent}</b><span>{line(delivery)}</span></li>}
        </ul>
        {delivery && !delivery.ready && <Banner tone="warning" icon={<BellOff />} title={t("announce.result.notReady")} />}
        {delivery && delivery.ready && delivery.failed > 0 && <p className={own.hint}>{t("announce.result.failedNote")}</p>}
        {delivery && delivery.dropped > 0 && <p className={own.hint}>{t("announce.result.dropped", { n: delivery.dropped })}</p>}
        {delivery && delivery.withoutPhone.length > 0 && <Button variant="secondary" icon={<BellOff />} onClick={() => setWho(delivery.withoutPhone)}>{t("announce.result.who")}</Button>}
      </div>}
    </Sheet>

    <Sheet open={opened !== null && !removing} onClose={() => setOpened(null)} title={opened?.title ?? t("announce.fallbackTitle")}
      subtitle={opened ? [opened.by ? t("announce.by", { name: opened.by }) : t("announce.byNone"), dayClock(opened.at, now), opened.audience].filter(Boolean).join(" · ") : undefined}
      footer={opened && <>
        {pinned(opened) && <Button block variant="secondary" loading={working} loadingLabel={t("announce.saving")} onClick={() => act("unpin")}>{t("announce.unpin")}</Button>}
        <Button block variant="danger-outline" icon={<Trash2 />} disabled={working} onClick={() => setRemoving(true)}>{t("announce.delete")}</Button>
      </>}>
      {opened?.body ? <Text variant="body-long">{opened.body}</Text> : <Text variant="body" color="2">{t("announce.noBody")}</Text>}
      {opened?.delivery && <p className={own.hint}>{opened.delivery.ready ? line(opened.delivery) : t("announce.result.notReady")}</p>}
    </Sheet>
    <ConfirmDialog open={removing} onCancel={() => { setRemoving(false); setOpened(null); }} onConfirm={() => act("remove")} busy={working} busyLabel={t("announce.del.busy")} tone="danger"
      title={t("announce.del.title")} body={t("announce.del.body")} confirmLabel={t("announce.del.confirm")} />
  </>;
}
