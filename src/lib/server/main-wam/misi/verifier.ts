import "server-only";
import type { MissionRule } from "@/lib/main-wam/misi/rules";
import type { VerifierResult } from "@/lib/main-wam/misi/verify";
import { runSuperAdminAiVerifier } from "./ai-verifier";

/*
 * The verifier of a mission photo. It is asked only after the rules the server can check alone (place,
 * tags, hours, tries: rules.ts checkRules) have passed, and it says lolos, gagal or ragu. Built in are
 * "ai" (owner, 2 Jan 2027: the AI looks first, the panitia correct what it doubts; its prompt, thresholds
 * and switch are in Admin, Verifikasi AI) and "manual", which always doubts, so every proof waits for a
 * person. The environment (MISI_VERIFIER) may name another one; unset means "ai", an unknown name means
 * "manual". A provider that throws or times out never approves or rejects: the answer is "ragu".
 */

/** Everything a verifier may read about one proof. Nothing here is a secret of the person. */
export type VerifierInput = {
  misi: { id: string; title: string; description: string };
  aturan: MissionRule[];
  /** The photo: its storage key and a way to get a short-lived address (null when storage cannot say). */
  foto: { key: string; address: () => Promise<string | null> };
  /** Where the phone said it was, and how far from the mission's point (null: the mission has no place). */
  lokasi: { latitude: number; longitude: number; accuracyM: number; distanceM: number | null } | null;
  tag: { id: string; name: string; department: string; bod: boolean }[];
  /** When the photo was taken (ISO). */
  waktu: string;
};

export type Verifier = { name: string; verify: (input: VerifierInput) => Promise<VerifierResult> };

export const manualVerifier: Verifier = {
  name: "manual",
  verify: async () => ({ putusan: "ragu", alasan: ["Menunggu tinjauan panitia."] }),
};

export const aiVerifier: Verifier = { name: "ai", verify: input => runSuperAdminAiVerifier("misi_foto", input) };

const providers = new Map<string, Verifier>([[manualVerifier.name, manualVerifier], [aiVerifier.name, aiVerifier]]);

/** The plug-in point: a provider registers itself under its name. */
export function registerVerifier(verifier: Verifier): void {
  providers.set(verifier.name, verifier);
}

const namedProvider = (env: Record<string, string | undefined>) => (env.MISI_VERIFIER ?? "").trim().toLowerCase();

/** The provider the configuration names: the AI when unset, "manual" when the name is unknown. */
export function selectedProvider(env: Record<string, string | undefined> = process.env): string {
  const name = namedProvider(env);
  if (!name) return aiVerifier.name;
  return providers.has(name) ? name : manualVerifier.name;
}

/**
 * May a Momen photo be sent by itself for a mission that rests on a pose alone (detect.ts autoModeOf)? Only when the
 * configuration asks for a verifier by name: the AI checking what people send does not widen what is sent for them.
 */
export function detectsByVerifier(env: Record<string, string | undefined> = process.env): boolean {
  return !!namedProvider(env) && selectedProvider(env) !== manualVerifier.name;
}

export const verifierFor = (name = selectedProvider()): Verifier => providers.get(name) ?? manualVerifier;

/** Runs the chosen provider; any failure is a doubt, never a verdict. */
export async function runVerifier(input: VerifierInput, name = selectedProvider()): Promise<{ provider: string; result: VerifierResult }> {
  const verifier = verifierFor(name);
  try {
    const result = await verifier.verify(input);
    const putusan = result?.putusan;
    if (putusan !== "lolos" && putusan !== "gagal" && putusan !== "ragu") throw new Error("verdict");
    return { provider: verifier.name, result: { putusan, alasan: Array.isArray(result.alasan) ? result.alasan.map(String).slice(0, 5) : [], ...(typeof result.skor === "number" ? { skor: result.skor } : {}) } };
  } catch {
    return { provider: verifier.name, result: { putusan: "ragu", alasan: ["Pemeriksa otomatis belum bisa memastikan. Menunggu tinjauan panitia."] } };
  }
}
