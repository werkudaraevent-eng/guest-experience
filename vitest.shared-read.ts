import { beforeEach } from "vitest";
import { clearSharedReads } from "./src/lib/server/shared-read";

// What a server keeps for a few seconds (shared-read.ts) must not carry over from one test to the next.
beforeEach(clearSharedReads);
