/*
 * Where a visit's photos for the lobby TV live (9 Dec 2026). A photo is stored privately, under the visit's own folder and a
 * name of its own (a random id), and shown to the TV through this site by an address that carries both: the TV board is open
 * to anyone who knows its address, and the address of a photo cannot be guessed. Pure, so the rules are tested.
 */

const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const GUEST_PHOTO_NAME = new RegExp(`^${ID}\\.webp$`);
const VISIT_ID = new RegExp(`^${ID}$`);
const PREFIX = "/api/tv/foto-tamu/";

/** The address the TV loads a stored photo from. */
export const guestPhotoAddress = (visitId: string, name: string) => `${PREFIX}${visitId}/${name}`;
/** The place in storage of a photo of this visit; null for a name that is not one of ours. */
export const guestPhotoKey = (visitId: string, name: string): string | null => (VISIT_ID.test(visitId) && GUEST_PHOTO_NAME.test(name) ? `hosting/${visitId}/${name}` : null);

/** Whether an address is one of the stored TV photos (of any visit). */
export const isGuestPhotoAddress = (address: string): boolean => address.startsWith(PREFIX);

/** The storage place an address stands for, only when it is a photo of this very visit. */
export function keyOfAddress(address: string, visitId: string): string | null {
  if (!address.startsWith(PREFIX)) return null;
  const [visit, name] = address.slice(PREFIX.length).split("?")[0].split("/");
  return visit === visitId && name ? guestPhotoKey(visit, name) : null;
}

/** Every picture a visit's TV setting points at (the background photo and the card photos). */
export const photoAddressesOf = (tv: { photo?: string; photos?: { src: string }[] } | null | undefined): string[] =>
  [tv?.photo ?? "", ...(tv?.photos ?? []).map(photo => photo.src)].filter(Boolean);

/** The stored photos a change leaves unused: pointed at before, not after. */
export function removedPhotoKeys(before: readonly string[], after: readonly string[], visitId: string): string[] {
  const kept = new Set(after);
  return [...new Set(before.filter(address => !kept.has(address)).map(address => keyOfAddress(address, visitId)).filter((key): key is string => !!key))];
}
