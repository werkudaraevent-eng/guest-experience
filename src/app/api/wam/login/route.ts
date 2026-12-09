import { z } from "zod";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { signIn } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";
// An email or a nama panggilan (13 Nov 2026).
const schema = z.object({ email: z.string().trim().min(2, "Isi email atau nama panggilan.").max(200), password: z.string().min(1, "Isi password.").max(200) });

/** POST: sign in to Pra WAM with the work email and password. */
export async function POST(request: Request) {
  return handle(async () => {
    checkOrigin(request);
    // A room or an office signs in from one network address (4 Des 2026: 60 people hit a limit of 8 together), so the
    // network gets a wide limit and each name typed its own small one, as the admin sign-in does.
    await enforceRateLimit(request, "pra-wam-login", 300);
    const { email, password } = validate(schema, await readJson(request, 2_000));
    await enforceRateLimit(request, `pra-wam-login:${email.toLowerCase()}`, 8);
    return success(await signIn(email, password), "Berhasil masuk.");
  });
}
