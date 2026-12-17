"use client";

import { ShirtSizePicker } from "@/components/shirt-size/ShirtSizePicker";
import { praWamApi } from "@/lib/routes";
import { praWamRequest } from "../api";

/** Ukuran kaos on its own page: the picker, saving through the person's own API. */
export function ShirtScreen({ initial }: { initial: string | null }) {
  return <ShirtSizePicker initial={initial} onSave={async size => { await praWamRequest(praWamApi.shirt, { method: "PUT", json: { size } }); }} />;
}
