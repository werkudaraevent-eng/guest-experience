import Link from "next/link";
import { CalendarClock, CalendarPlus, Clock, DoorOpen } from "lucide-react";
import { BookButton } from "@/components/booking/RoomBooking";
import { RoomDay } from "@/components/booking/RoomDay";
import { AccountPhoto } from "@/components/booking/RoomFrame";
import css from "@/components/booking/room.module.css";
import { AgendaCarousel } from "@/components/pra-wam/AgendaCarousel";
import days from "@/components/pra-wam/day-rooms.module.css";
import own from "@/components/pra-wam/desktop/home.module.css";
import base from "@/components/pra-wam/pra-wam.module.css";
import { bookingWhere, clockLabel, dayLabel, wibDate, wibTime } from "@/lib/pra-wam/appraisal";
import { bookingPath } from "@/lib/routes";
import { myOfficeBookings, officeDay } from "@/lib/server/booking/bookings";
import { openDates } from "@/lib/server/booking/form";
import { requireBookingPage } from "@/lib/server/booking/session";
import { listRooms, memberDepartments } from "@/lib/server/pra-wam/appraisal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Beranda" };

const greeting = (now: Date) => {
  const hour = Number(wibTime(now.toISOString()).slice(0, 2));
  return hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";
};
const dateIn = (now: Date, style: "long" | "short") => new Intl.DateTimeFormat("id-ID", { weekday: style, day: "numeric", month: style, timeZone: "Asia/Jakarta" }).format(now);

/**
 * Beranda, as Pra WAM's (30 Des 2026): the greeting, the person's coming bookings as the agenda
 * carousel (the one running or next first), Book ruang, and the rooms of today (or of the next day
 * that can be booked) with Book on each.
 */
export default async function BookingHome() {
  const member = await requireBookingPage(bookingPath.home);
  const now = new Date();
  const today = wibDate(now.toISOString());
  const date = openDates(now)[0];
  const [day, mine, rooms, departments] = await Promise.all([officeDay(date, member), myOfficeBookings(member, today), listRooms(), memberDepartments(member.id).catch(() => [])]);
  const coming = mine.filter(item => new Date(item.endsAt) > now).slice(0, 8);
  return <div className={css.home}>
    <div className={own.col}>
      <header className={own.homeHead}>
        <AccountPhoto name={member.name} photo={member.photo} className={`${own.homeAvatar} ${own.phoneOnly}`} />
        <div className={own.homeTitle}>
          <h1 className={own.greet}>
            <span className={own.hello}>{greeting(now)}<span aria-hidden> · </span><span className={own.phoneOnly}>{dateIn(now, "short")}</span><span className={own.deskOnly}>{dateIn(now, "long")}</span></span>
            <span className={own.greetName} title={member.name}>{member.name}</span>
          </h1>
        </div>
      </header>

      {coming.length === 0 ? <section className={base.card}>
        <h2>Belum ada booking</h2>
        <p className={`${base.meta} ${own.prose}`}>Ruangan yang kamu pesan, atau yang mengajakmu, muncul di sini.</p>
      </section> : <AgendaCarousel start={0} labels={coming.map(item => item.title)}>
        {coming.map((item, index) => {
          const on = wibDate(item.startsAt);
          return <section key={item.id} className={base.hero} aria-label={item.title}>
            <div className={base.heroTop}><span>{new Date(item.startsAt) <= now ? "Sedang berlangsung" : index === 0 ? "Berikutnya" : "Nanti"} · {item.mine ? "Booking kamu" : `Diajak ${item.bookedBy.name}`}</span><span>{on === today ? "Hari ini" : ""}</span></div>
            <h2>{item.title}</h2>
            <span className={base.heroLine}><Clock aria-hidden />{on === today ? "" : `${dayLabel(on)} · `}{clockLabel(wibTime(item.startsAt))}–{clockLabel(wibTime(item.endsAt))} WIB</span>
            <span className={base.heroLine}><DoorOpen aria-hidden />{bookingWhere(item, rooms)}</span>
            <Link className={`${base.heroButton} ${own.wide}`} href={bookingPath.booking(item.id)}><CalendarClock size={20} aria-hidden />Lihat booking</Link>
          </section>;
        })}
      </AgendaCarousel>}
      <BookButton><CalendarPlus size={18} aria-hidden /> Book ruang</BookButton>
    </div>

    <section className={`${days.day} ${css.rooms}`} aria-labelledby="ruang-hari">
      <h2 id="ruang-hari" className={days.heading}>{date === today ? "Ruang hari ini" : "Ruang"} · {dayLabel(date)}</h2>
      <RoomDay date={date} rooms={day.rooms} bookings={day.bookings} departments={departments} now={now.toISOString()} canBook />
    </section>
  </div>;
}
