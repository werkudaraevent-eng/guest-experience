import { describe, expect, it } from "vitest";
import { t } from "./i18n";
import { MOXY_NAME, TANYA_ROLES, TANYA_STARTERS, historyFor, tanyaRoleOf, tanyaSchema } from "./tanya";

/* The shared parts of Tanya Moxy: the body the server accepts, who counts as which role, the last 2 turns, the starters. */

describe("Tanya Moxy: shared rules", () => {
  it("accepts a question of 2 to 500 characters with at most 2 turns before it, nothing else", () => {
    expect(tanyaSchema.safeParse({ question: "Halo" }).success).toBe(true);
    expect(tanyaSchema.safeParse({ question: " a " }).success).toBe(false);
    expect(tanyaSchema.safeParse({ question: "x".repeat(501) }).success).toBe(false);
    expect(tanyaSchema.safeParse({ question: "Halo", history: Array.from({ length: 4 }, () => ({ role: "user", text: "a" })) }).success).toBe(true);
    expect(tanyaSchema.safeParse({ question: "Halo", history: Array.from({ length: 5 }, () => ({ role: "user", text: "a" })) }).success).toBe(false);
    expect(tanyaSchema.safeParse({ question: "Halo", extra: true }).success).toBe(false);
  });

  it("keeps only the last 2 turns", () => {
    const turns = Array.from({ length: 7 }, (_, index) => ({ role: index % 2 ? "assistant" as const : "user" as const, text: `t${index}` }));
    expect(historyFor(turns).map(turn => turn.text)).toEqual(["t3", "t4", "t5", "t6"]);
  });

  it("reads a Navigator WAM before BOD and panitia", () => {
    expect(tanyaRoleOf({ roles: [], position: "Intern Contoh" })).toBe("navigator");
    expect(tanyaRoleOf({ roles: ["bod"], position: "Direktur Contoh" })).toBe("bod");
    expect(tanyaRoleOf({ roles: ["panitia"], position: "Staf Contoh" })).toBe("panitia");
    expect(tanyaRoleOf({ roles: [], position: "Staf Contoh" })).toBe("peserta");
  });

  it("gives every role 3 or 4 starters with text in both languages", () => {
    for (const role of TANYA_ROLES) {
      expect(TANYA_STARTERS[role].length).toBeGreaterThanOrEqual(3);
      expect(TANYA_STARTERS[role].length).toBeLessThanOrEqual(4);
      for (const key of TANYA_STARTERS[role]) expect(t("en", key)).not.toBe(t("id", key));
    }
    expect(MOXY_NAME).toBe("Moxy");
  });
});
