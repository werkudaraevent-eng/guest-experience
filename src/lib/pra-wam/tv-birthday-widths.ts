/*
 * How wide each printable ASCII letter (space to ~) is in the faces of the birthday card, in
 * thousandths of the em. Measured in Chrome with canvas measureText at 100 px (3 Dec 2026), not
 * guessed: a name's width depends too much on its letters (an "m" is three times an "i") for a
 * letter count to be trusted. Anything else (accents, curly quotes, emoji) is taken as the widest
 * ordinary letter, so a line is never counted narrower than it is.
 */
const parse = (text: string) => text.trim().split(/\s+/).map(Number);

/** The name and the day: Playfair Display ExtraBold (the board). */
const PLAYFAIR_800 = parse(`228 297 393 615 591 724 918 215 326 326 477 569 275 475 276 367 660 388 538 500 539 474 576 472 574 567 298 300 600 631 600 524 886 680 688 711 793 642 600 745 815 389 377 734 618 946 727 810 659 810 706 598 683 691 680 989 710 633 604 331 367 331 526 591 300 524 593 500 603 504 358 562 615 323 307 597 320 910 619 570 606 593 474 467 351 614 514 792 541 524 473 343 264 343 675`);
/** The wish: Cormorant Garamond Bold Italic (the board; the Semi-Bold of the wish's text is a hair narrower). */
const CORMORANT_700_ITALIC = parse(`234 219 337 444 404 529 765 139 290 290 448 398 234 305 207 305 448 291 373 354 433 374 425 392 440 426 207 222 407 468 407 295 729 605 561 588 636 531 485 633 675 336 317 625 505 742 655 655 532 655 635 470 553 620 599 833 580 535 557 253 305 251 353 363 166 444 451 347 450 357 268 388 455 247 249 412 247 685 475 408 405 421 356 316 301 476 448 628 430 453 344 263 152 264 443`);
/** The name on a TV without Playfair: Georgia Bold. */
const GEORGIA_BOLD = parse(`254 376 510 703 641 879 799 269 447 447 482 703 328 379 328 472 701 490 626 625 649 599 648 554 676 648 367 367 703 703 703 548 967 758 757 715 834 721 671 807 913 446 595 817 686 1023 839 820 701 820 797 649 684 833 762 1126 809 732 689 447 472 447 703 703 500 596 646 531 663 572 393 577 680 354 346 632 344 1016 690 636 658 648 520 513 397 677 567 863 588 562 525 500 388 500 703`);
/** The wish on a TV without Cormorant: Georgia Bold Italic. */
const GEORGIA_BOLD_ITALIC = parse(`254 376 510 703 641 879 799 269 447 447 482 703 328 379 328 472 701 490 626 625 649 599 648 566 676 648 367 367 703 703 703 548 967 758 759 715 834 721 671 807 913 451 595 817 686 1033 830 820 706 820 797 653 684 833 762 1126 802 732 689 447 472 447 703 703 500 660 649 536 663 557 381 649 675 366 365 641 354 1002 690 636 663 650 534 517 417 685 612 934 583 669 517 500 388 500 703`);

export type BirthdayFace = "name-board" | "name-lite" | "wish-board" | "wish-lite";
/** What an old TV's own serif may add to Georgia's width: Noto Serif and Droid Serif are a little wider. */
const OLD_TV = 1.08;
const FACES: Record<BirthdayFace, { widths: number[]; factor: number }> = {
  "name-board": { widths: PLAYFAIR_800, factor: 1 },
  "name-lite": { widths: GEORGIA_BOLD, factor: OLD_TV },
  "wish-board": { widths: CORMORANT_700_ITALIC, factor: 1 },
  "wish-lite": { widths: GEORGIA_BOLD_ITALIC, factor: OLD_TV },
};

/** The width of `text` in `face`, in em, with `spacing` em added after each letter (the name's tracking is minus 0.02). */
export function textWidth(text: string, face: BirthdayFace, spacing = 0): number {
  const { widths, factor } = FACES[face];
  const widest = widths["M".charCodeAt(0) - 32];
  let total = 0;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    total += (code >= 32 && code < 127 ? widths[code - 32] : widest) / 1000 + spacing;
  }
  return total * factor;
}
