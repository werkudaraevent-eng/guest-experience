"use client";

import { ShirtSizePicker } from "@/components/shirt-size/ShirtSizePicker";

/** Saving waits a moment and either works or, with ?gagal=1, fails: enough to see both states. */
export function Preview({ initial, fail }: { initial: string | null; fail: boolean }) {
  return <ShirtSizePicker initial={initial} onSave={() => new Promise<void>((resolve, reject) => setTimeout(() => (fail ? reject(new Error("preview")) : resolve()), 700))} />;
}
