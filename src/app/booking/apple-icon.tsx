import { appSquareIcon } from "@/lib/server/app-preview";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return appSquareIcon("BR", { bg: "#006EC1", accent: "#FFBA00", ink: "#FFFFFF" }, 180, false);
}
