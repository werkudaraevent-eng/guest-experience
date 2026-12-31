import { expect, it, vi } from "vitest";
import type { AssistantRequest } from "@/lib/server/ai/assistant";

const state = vi.hoisted(() => ({ asked: [] as AssistantRequest[], text: "" }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/admin-session", () => ({ requireApiAdmin: async () => "super" }));
vi.mock("@/lib/server/http", async original => ({ ...(await original<typeof import("@/lib/server/http")>()), checkOrigin: () => undefined }));
vi.mock("@/lib/server/ai/assistant", () => ({ askAssistant: async (request: AssistantRequest) => { state.asked.push(request); return { ok: true, text: state.text, provider: "anthropic", model: "m", ms: 1, attempts: [] }; } }));
const { POST } = await import("./route");

const run = async (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries({ systemPrompt: "Nilai.", autoPassPct: "85", reviewPct: "50", ...fields })) form.append(name, value);
  form.append("photo", new File(["x"], "a.jpg", { type: "image/jpeg" }));
  return (await (await POST(new Request("https://contoh.test/uji", { method: "POST", body: form }))).json()).data;
};

it("judges a post the way the app does, with both scores", async () => {
  state.text = '{"spam":1,"ai":92,"alasan":"Ada tanda air."}';
  expect(await run({ taskKey: "momen_kualitas", title: "Seru" })).toEqual({ putusan: "Buatan AI", skor: 92, alasan: ["Ada tanda air.", "Skor spam 1, skor buatan AI 92."] });
  expect(state.asked[0].prompt).toContain('caption "Seru"');
  state.text = "Maaf.";
  expect(await run({ taskKey: "momen_kualitas", title: "" })).toMatchObject({ putusan: "Belum dinilai", skor: 0 });
});
it("still tries a mission as before", async () => {
  state.text = '{"putusan":"lolos","skor":90,"alasan":["Sesuai."]}';
  expect(await run({ taskKey: "misi_foto", title: "Papan" })).toEqual({ putusan: "lolos", skor: 90, alasan: ["Sesuai."] });
});
