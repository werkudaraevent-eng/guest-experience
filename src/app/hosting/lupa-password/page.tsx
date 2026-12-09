import { HostingForgot } from "@/components/hosting/HostingAuth";

export const metadata = { title: "Lupa password" };

/** Lupa password: a request to reset the account to the first password (the same requests as WAM's and WG People's). */
export default function HostingForgotPage() {
  return <HostingForgot />;
}
