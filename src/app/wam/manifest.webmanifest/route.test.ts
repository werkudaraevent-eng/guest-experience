import { expect, it } from "vitest";
import { MAIN_WAM_PATH, praWamPath } from "@/lib/routes";
import { GET } from "./route";

it("the installed WAM keeps its identity and holds its first page and WAM 2026's address, so neither opens with a browser bar", async () => {
  const manifest = await GET().json();
  expect(manifest).toMatchObject({ id: "/wam/", start_url: "/wam/", scope: "/wam", display: "standalone" });
  for (const path of [praWamPath.home, MAIN_WAM_PATH, `${MAIN_WAM_PATH}/masuk`, praWamPath.login()]) expect(path.startsWith(manifest.scope), path).toBe(true);
});
