import pw from "@/components/pra-wam/pra-wam.module.css";
import { AppLoading } from "@/components/ui/AppLoading";

/** Booking Ruangan's own loading screen, in Pra WAM's colours and the person's light or dark. */
export default function BookingLoading() {
  return <div className={pw.app}><AppLoading tone="wam" name="Booking Ruangan" /></div>;
}
