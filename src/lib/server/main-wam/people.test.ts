import { beforeEach, expect, it, vi } from "vitest";
import { fake, newRequest } from "./fake-db.test-helper";

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./demo", () => ({ demoOn: async () => false }));
let name = "Rani";
const listPeople = vi.fn(async () => [{ id: "p1", name, fullName: `${name} Contoh`, department: "CoE", active: true }]);
vi.mock("../pra-wam/appraisal", () => ({ listPeople }));

const { mainWamPeople } = await import("./people");
let photo: { photo_key: string | null; photo_updated_at: string };
beforeEach(() => {
  newRequest(); listPeople.mockClear(); name = "Rani";
  photo = { photo_key: "pra-wam/foto/p1/a.webp", photo_updated_at: "2027-01-05T01:00:00Z" };
  fake.answer = q => ({ data: q.table === "pw_accounts" && photo.photo_key ? [{ employee_id: "p1", ...photo }] : [] });
});

it("reads the names once for everyone, and each person's photo every time: a new photo shows at once", async () => {
  const before = (await mainWamPeople()).get("p1");
  photo = { photo_key: "pra-wam/foto/p1/b.webp", photo_updated_at: "2027-01-05T02:00:00Z" };
  newRequest(undefined, { soon: true });
  const after = (await mainWamPeople()).get("p1");
  expect(listPeople).toHaveBeenCalledTimes(1);
  expect(after?.photo).toBeTruthy();
  expect(after?.photo).not.toBe(before?.photo);
  photo = { ...photo, photo_key: null };
  newRequest(undefined, { soon: true });
  expect((await mainWamPeople()).get("p1")?.photo).toBeNull();
});
