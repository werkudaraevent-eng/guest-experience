import { appSquareIcon } from "@/lib/server/app-preview";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return appSquareIcon("BR", { bg: "#006EC1", accent: "#FFBA00", ink: "#FFFFFF" }, 64, true);
}
