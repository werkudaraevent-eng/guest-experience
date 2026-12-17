"use client";

import { ShirtScreen } from "@/components/pra-wam/shirt/ShirtScreen";
import { ShirtSizePicker } from "@/components/shirt-size/ShirtSizePicker";

/** Saving waits a moment and either works or, with ?gagal=1, fails: enough to see both states. ?tutup=1 is the closed page, as the app shows it. */
export function Preview({ initial, fail, closed }: { initial: string | null; fail: boolean; closed: boolean }) {
  if (closed) return <ShirtScreen initial={initial} state="tutup" />;
  return <ShirtSizePicker initial={initial} onSave={() => new Promise<void>((resolve, reject) => setTimeout(() => (fail ? reject(new Error("preview")) : resolve()), 700))} />;
}
