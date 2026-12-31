/*
 * "{nama}" in a notification's text: each person's nama panggilan stands there for them. The text is stored with the slot in it;
 * whoever shows it to one person fills it (fillName), whoever shows it to many people leaves it out (withoutName). Pure.
 */

export const NAME_SLOT = "{nama}";
/** Also as someone may type it by hand: "{Nama}", "{ nama }", "{name}". */
const SLOT = String.raw`\{\s*(?:nama|name)\s*\}`;

export const hasNameSlot = (text: string) => new RegExp(SLOT, "i").test(text);

/** The text for one person; without a name it reads like withoutName. */
export function fillName(text: string, name: string | null | undefined): string {
  return name ? text.replace(new RegExp(SLOT, "gi"), () => name) : withoutName(text);
}

/** The text for many people at once: "{nama}, selamat datang" reads "Selamat datang"; "Halo {nama}, ayo" reads "Halo, ayo". */
export function withoutName(text: string): string {
  if (!hasNameSlot(text)) return text;
  const plain = text
    .replace(new RegExp(String.raw`([^\s,.!?])[,\s]*${SLOT}(?=\s*[,.!?]|\s*$)`, "gi"), "$1")
    // At the start of a sentence: the next word becomes its first.
    .replace(new RegExp(String.raw`(^\s*|[.!?]\s+)${SLOT}[,.!?:\s]*(\S?)`, "gi"), (_, before: string, next: string) => before + next.toUpperCase())
    .replace(new RegExp(String.raw`${SLOT}\s*`, "gi"), "")
    .trim();
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}

type Text = { title: string; body: string };
export const noteHasName = (note: Text) => hasNameSlot(note.title) || hasNameSlot(note.body);
export const namedNote = <T extends Text>(note: T, name: string | null | undefined): T => ({ ...note, title: fillName(note.title, name), body: fillName(note.body, name) });
export const namelessNote = <T extends Text>(note: T): T => namedNote(note, null);
