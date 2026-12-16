import { appSquareIcon } from "@/lib/server/app-preview";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return appSquareIcon("BK", { bg: "#0F766E", accent: "#99F6E4", ink: "#F8FAFC" }, 180, false);
}
