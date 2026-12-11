import { describe, expect, it } from "vitest";
import { praWamSecret, safePraWamNext, signPraWamSession, verifyPraWamSession } from "./session-token";

const secret = "s".repeat(40);
const person = { employeeId: "2f1c6a4e-8b7d-4c3a-9e21-5d6f7a8b9c0d", version: 2 };

describe("WAM session cookie", () => {
  it("round-trips the person and version", () => {
    expect(verifyPraWamSession(secret, signPraWamSession(secret, person))).toEqual(person);
  });
  it("refuses a changed, foreign, or expired cookie", () => {
    const token = signPraWamSession(secret, person);
    expect(verifyPraWamSession(secret, token.replace(".2.", ".3."))).toBeNull();
    expect(verifyPraWamSession("t".repeat(40), token)).toBeNull();
    expect(verifyPraWamSession(secret, token, Date.now() + 366 * 24 * 3600 * 1000)).toBeNull();
    // 11 Des 2026: a person stays signed in for a year, so a cookie from the day before the event is still good in January.
    expect(verifyPraWamSession(secret, token, Date.now() + 200 * 24 * 3600 * 1000)).toEqual(person);
    // A cookie claiming longer than the limit is refused, even with a good signature.
    expect(verifyPraWamSession(secret, signPraWamSession(secret, person, Date.now() + 40 * 24 * 3600 * 1000), Date.now())).toBeNull();
    expect(verifyPraWamSession(null, token)).toBeNull();
  });
  it("needs a secret of at least 32 characters", () => {
    expect(praWamSecret({ WAM_SESSION_SECRET: "short" })).toBeNull();
    expect(praWamSecret({ WAM_SESSION_SECRET: secret })).toBe(secret);
  });
  it("only returns to WAM pages after signing in", () => {
    expect(safePraWamNext("/wam/appraisal")).toBe("/wam/appraisal");
    expect(safePraWamNext("/wam/login")).toBeNull();
    expect(safePraWamNext("//evil.example")).toBeNull();
    expect(safePraWamNext("/admin")).toBeNull();
  });
});
