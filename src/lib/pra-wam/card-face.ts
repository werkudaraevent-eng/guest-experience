import { cardName } from "./figures";

/*
 * The front of a character card, and nothing else: what `drawFront` (cardArt) needs to draw it. WAM 2026 shows
 * the card on Saya and on a roommate's profile, and sends this instead of the whole CardView, which also carries
 * the reason it was drawn and, on one's own card, answers and vouchers. Pure: shared by the server and the screens.
 */

type Picture = { image: string | null };
export type CardFace = {
  serial: number | null; trial: boolean;
  character: Picture & { name: string; class: string };
  tier: { key: string; name: string; color: string; sort: number };
  background: Picture; stickers: Picture[];
  figure: (Picture & { name: string; legend: boolean }) | null;
  colors: [string, string];
};

/** A card with its words: the name, the kind ("Ahli Siasat") and the level, for the line beside the picture and its alt text. */
export type CardSummary = { name: string; kind: string; tier: string; face: CardFace };

/** Rebuilt field by field, so nothing else a card carries goes out. */
export function cardSummary(card: CardFace & { character: { figure: string } }): CardSummary {
  const { character, tier, figure } = card;
  return {
    name: cardName(card),
    kind: figure ? character.class : [character.figure, character.class].filter(Boolean).join(" · "),
    tier: tier.name,
    face: {
      serial: card.serial, trial: card.trial,
      character: { name: character.name, class: character.class, image: character.image },
      tier: { key: tier.key, name: tier.name, color: tier.color, sort: tier.sort },
      background: { image: card.background.image }, stickers: card.stickers.map(sticker => ({ image: sticker.image })),
      figure: figure ? { name: figure.name, image: figure.image, legend: figure.legend } : null,
      colors: [card.colors[0], card.colors[1]],
    },
  };
}
