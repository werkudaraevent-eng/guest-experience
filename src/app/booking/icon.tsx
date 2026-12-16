import { appSquareIcon } from "@/lib/server/app-preview";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return appSquareIcon("BK", { bg: "#0F766E", accent: "#99F6E4", ink: "#F8FAFC" }, 64, true);
}
