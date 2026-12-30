import type { WrappedData } from "./wrapped";

/** Wrapped v2 with sample numbers (the prototype's), for dev-preview and the screen's tests only. Never shown in the app. */
export const SAMPLE_WRAPPED: WrappedData = {
  name: "Rani",
  attendance: { attended: 14, total: 16, first: "Kereta ke Malang", lively: "Karaoke Night", last: "Awarding Night" },
  momen: { uploaded: 38, tagged: 12, top: { src: null, reactions: 25, session: "Karaoke Night" } },
  team: { name: "OPUS", rank: 3, mates: 9, points: 3400, missions: 11, carbonKg: 12.4, carbonAverageKg: 15.1 },
  video: null,
};

/** Every part empty: what a person with no saved data sees. */
export const SAMPLE_WRAPPED_EMPTY: WrappedData = { name: "Rani", attendance: null, momen: null, team: null, video: null };
