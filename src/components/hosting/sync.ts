import type { HostingOptions } from "@/lib/hosting/fields";
import type { PatchVisitInput } from "@/lib/hosting/schemas";
import type { Draft, Visit } from "@/lib/hosting/visit";

/**
 * What the real Hosting app (/hosting) lets HostingApp do with the server (8 Dec 2026). The
 * prototype passes none and keeps made-up visits in memory. HostingApp shows each change at once
 * and asks the server in the background; a refusal puts the visit back and says why.
 */
export type HostingSync = {
  create(draft: Draft): Promise<Visit>;
  /** One change; the answer is the visit as the server now has it (a cancelled one is just gone from the list). */
  change(id: string, patch: PatchVisitInput): Promise<Visit>;
  saveOptions(options: HostingOptions): Promise<HostingOptions>;
  signOut(): Promise<void>;
};
