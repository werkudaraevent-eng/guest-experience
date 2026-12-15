import { SEAT_ROLE_MARK, SEAT_ROOM, seatPlace, seatRoleLabels, seatSpots, type SeatOccupant, type SeatRole, type SeatSpot } from "@/lib/pra-wam/invitation-seating";
import s from "./invitation.module.css";

/*
 * The meeting room seen from above, drawn from the real room (a photograph of it, 15 Des 2026): the TV on the
 * north wall, windows on the west wall, curtains and the door on the east, one long table (black cloth, a red
 * runner, lamps and plants, blue toile at the head), a round table in the south-west corner. The chairs follow
 * the head count; the viewer's chair is the one lit orange with an "Anda" tag, the BOD's chairs are gold, the
 * EO's light blue, the HOD's teal, the secretary's violet, each marked with its position (BOD, EO, HOD, SEK); an
 * empty chair is only an outline. The panitia seats
 * everyone (Admin WAM → Denah duduk), this only draws it. Every chair is a button: tapping (or Enter) picks it.
 */

const { w, h, table, round, chair } = SEAT_ROOM;
const HALF = chair / 2;
const WALL = 12;
const TAG_W = 34;
const HIT = 34;

/** Where the "Anda" tag sits, away from the table so it never lands on another chair. */
function tagAt(spot: SeatSpot): { x: number; y: number; anchor: "start" | "middle" | "end" } {
  switch (spot.zone) {
    case "window": case "extra": return { x: spot.x - 16, y: spot.y + 4, anchor: "end" };
    case "door": return { x: spot.x + 16, y: spot.y + 4, anchor: "start" };
    case "head": return { x: spot.x, y: spot.y + 28, anchor: "middle" };
    case "round": return { x: spot.x, y: spot.y + (spot.y > round.cy ? 28 : -20), anchor: "middle" };
  }
}

export type ChairKind = "you" | SeatRole | "kosong";

function Chair({ spot, kind, label, picked, onPick }: { spot: SeatSpot; kind: ChairKind; label: string; picked: boolean; onPick: () => void }) {
  return <g transform={`translate(${spot.x.toFixed(1)} ${spot.y.toFixed(1)}) rotate(${spot.facing})`} className={`${s.chairBtn} ${kind === "you" ? s.mapYou : ""}`}
    role="button" tabIndex={0} aria-label={label} aria-pressed={picked} onClick={onPick}
    onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onPick(); } }}>
    {/* a bigger invisible target than the chair itself, so a thumb finds it */}
    <rect x={-HIT / 2} y={-HIT / 2} width={HIT} height={HIT} fill="transparent" />
    {picked && <rect x={-HALF - 4} y={-HALF - 4} width={chair + 8} height={chair + 12} rx={9} className={s.chairPicked} />}
    {/* the chair faces north at 0: its back is the bar on the south edge */}
    <rect x={-HALF} y={HALF - 4} width={chair} height={6} rx={3} className={s[`chair_${kind}_back`]} />
    <rect x={-HALF} y={-HALF} width={chair} height={chair} rx={6} className={s[`chair_${kind}`]} />
    {kind !== "you" && kind !== "kosong" && SEAT_ROLE_MARK[kind] && <text transform={`rotate(${-spot.facing})`} x={0} y={3} textAnchor="middle" fontSize="8" fontWeight="800" className={s.chairLetter}>{SEAT_ROLE_MARK[kind]}</text>}
  </g>;
}

/** What a chair is, in words, for a screen reader and the title of a tap. */
export function chairLabel(index: number, spot: SeatSpot, seat: SeatOccupant | null | undefined, mine: boolean): string {
  const who = mine ? "kursi Anda" : seat ? `${seat.name}${seat.role === "peserta" ? "" : `, ${seatRoleLabels[seat.role]}`}` : "kosong";
  return `Kursi ${index + 1}, ${who}. ${seatPlace(spot)}`;
}

export function SeatMap({ total, mine, room, seats, picked, onPick }: { total: number; mine: number | null; room: string; seats: (SeatOccupant | null)[]; picked: number | null; onPick: (index: number) => void }) {
  const spots = seatSpots(total);
  const yours = mine !== null ? spots[mine] : undefined;
  const tag = yours ? tagAt(yours) : null;
  const lamps = [118, 172, 226, 280, 334];
  const label = yours ? `Denah ruang ${room}. Kursi Anda: ${seatPlace(yours)}. Pilih kursi untuk melihat siapa yang duduk di sana.` : `Denah ruang ${room}. Pilih kursi untuk melihat siapa yang duduk di sana.`;

  return <svg className={s.map} viewBox={`0 0 ${w} ${h}`} role="group" aria-label={label}>
    <defs>
      <pattern id="iv-floor" width="48" height="24" patternUnits="userSpaceOnUse">
        <rect width="48" height="24" fill="#7b4f39" />
        <path d="M0 .5H48M24 .5V24" stroke="rgba(255,236,214,.12)" strokeWidth="1" fill="none" />
      </pattern>
      <pattern id="iv-toile" width="14" height="14" patternUnits="userSpaceOnUse">
        <rect width="14" height="14" fill="#dfe6f1" />
        <circle cx="4" cy="4" r="2" fill="#27407a" /><circle cx="11" cy="10" r="1.5" fill="#27407a" />
      </pattern>
      <radialGradient id="iv-lamp"><stop offset="0" stopColor="#ffe9b0" stopOpacity=".9" /><stop offset="1" stopColor="#ffe9b0" stopOpacity="0" /></radialGradient>
      <linearGradient id="iv-tv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c8321c" /><stop offset="1" stopColor="#1c1214" /></linearGradient>
    </defs>

    {/* the room: floor, then the white walls around it */}
    <rect x="0" y="0" width={w} height={h} rx="22" fill="#f4eee4" />
    <rect x={WALL} y={WALL} width={w - 2 * WALL} height={h - 2 * WALL} rx="8" fill="url(#iv-floor)" />

    {/* north wall: the TV */}
    <rect x="150" y={WALL - 2} width="60" height="9" rx="2" fill="url(#iv-tv)" />

    {/* west wall: three windows onto the garden, curtains tied at both ends */}
    {[74, 148, 222].map(y => <g key={y}>
      <rect x="2" y={y} width={WALL + 2} height="62" rx="2" fill="#1f2c24" />
      <rect x="4" y={y + 3} width={WALL - 4} height="56" fill="#78a35f" />
    </g>)}
    <path d={`M${WALL} 66 q14 6 10 24 q-6 14 -10 22z M${WALL} 290 q14 -6 10 -24 q-6 -14 -10 -22z`} fill="rgba(255,255,255,.55)" />

    {/* east wall: curtains, and the door (open leaf) at the south end */}
    <path d={`M${w - WALL} 70 q-16 8 -12 30 q4 18 12 30z M${w - WALL} 250 q-16 8 -12 30 q4 18 12 30z`} fill="rgba(255,255,255,.55)" />
    <rect x={w - WALL - 1} y="392" width="14" height="86" fill="#f4eee4" />
    <path d={`M${w - WALL} 392 v86`} stroke="#1c1c20" strokeWidth="3" />
    <path d={`M${w - WALL} 392 L${w - WALL - 38} 404`} stroke="#1c1c20" strokeWidth="3" strokeLinecap="round" />

    {/* plants beside the TV, as in the room */}
    {[[46, 44, 15], [66, 58, 11], [34, 66, 10]].map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#3d7a3a" opacity=".92" />)}

    {/* the long table: black cloth, red runner, lamps, blue toile at the head */}
    <rect x={table.x} y={table.y} width={table.w} height={table.h} rx="5" fill="#1c1c21" />
    <rect x={table.x + 22} y={table.y + 4} width={table.w - 44} height={table.h - 50} fill="#b0252c" />
    <rect x={table.x} y={table.y + table.h - 44} width={table.w} height="44" rx="5" fill="url(#iv-toile)" />
    {lamps.map((y, index) => <g key={y}>
      <circle cx={table.x + table.w / 2} cy={y} r="17" fill="url(#iv-lamp)" />
      <circle cx={table.x + table.w / 2} cy={y} r="5" fill="#fff4d6" />
      <circle cx={table.x + table.w / 2 + (index % 2 ? 11 : -11)} cy={y + 14} r="4" fill="#4f9a47" />
    </g>)}

    {/* the round table in the south-west corner */}
    <circle cx={round.cx} cy={round.cy} r={round.r} fill="#17171b" />
    <circle cx={round.cx} cy={round.cy} r="13" fill="#27407a" />
    <circle cx={round.cx} cy={round.cy} r="4" fill="#fff4d6" />

    {spots.map((spot, index) => <Chair key={index} spot={spot} kind={index === mine ? "you" : seats[index]?.role ?? "kosong"} picked={index === picked}
      label={chairLabel(index, spot, seats[index], index === mine)} onPick={() => onPick(index)} />)}

    {yours && tag && <g aria-hidden>
      <rect x={tag.anchor === "end" ? tag.x - TAG_W : tag.anchor === "start" ? tag.x : tag.x - TAG_W / 2} y={tag.y - 13} width={TAG_W} height="18" rx="9" fill="#fff" />
      <text x={tag.anchor === "end" ? tag.x - TAG_W / 2 : tag.anchor === "start" ? tag.x + TAG_W / 2 : tag.x} y={tag.y} textAnchor="middle" fontSize="11" fontWeight="700" fill="#2b0600">Anda</text>
    </g>}
  </svg>;
}
