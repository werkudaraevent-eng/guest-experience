import Link from "next/link";
import type { ReactNode } from "react";
import { Leaf, TrainFront, Users } from "lucide-react";
import { StatCard, StatRow } from "@/components/console";
import { CARBON_ADMIN_FACTORS, type CarbonAdminData, type CarbonAdminTrip } from "@/lib/main-wam/admin/karbon";
import { extraKg, type CarbonExtraInput } from "@/lib/main-wam/panitia/carbon-extra";
import { mainWamAdminPath } from "@/lib/routes";
import css from "../game/game-admin.module.css";
import own from "./karbon-admin.module.css";

/*
 * Admin WAM 2026 → Jejak karbon (owner, 23 Dec 2026). Read-only: the module's switch, the event's total and
 * its three parts, what it was counted from, each train and bus leg, how many participants filled in their own
 * answer (counts only), and the factors. Every change happens where its data lives (Pengaturan, Info acara,
 * Perjalanan, Misi), linked from here.
 */

const kg = (value: number) => Math.round(value).toLocaleString("id-ID");
const number = (value: number) => value.toLocaleString("id-ID", { maximumFractionDigits: 4 });
const share = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

const KIND: Record<CarbonExtraInput["kind"], string> = { makan: "Makan", perjalanan: "Perjalanan", sampah: "Sampah" };
/** "120 porsi", "2 mobil, 15 km, pulang-pergi", "38,5 kg sampah". */
const extraAmount = (input: CarbonExtraInput) => input.kind === "makan" ? `${number(input.portions)} porsi`
  : input.kind === "sampah" ? `${number(input.kg)} kg sampah`
    : `${input.vehicles} ${input.vehicle}, ${number(input.km)} km${input.roundTrip ? ", pulang-pergi" : ""}`;

function Empty({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return <div className={css.empty}>{icon}<strong>{title}</strong><span>{body}</span></div>;
}

function Go({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className={css.secondaryBtn}>{children}</Link>;
}

function TripRow({ trip }: { trip: CarbonAdminTrip }) {
  return <tr>
    <td>
      <span className={own.trip}>
        <span className={css.bold}>{trip.title || "Tanpa judul"}</span>
        <span className={css.subText}>{trip.direction === "pulang" ? "Pulang" : "Berangkat"}</span>
      </span>
    </td>
    <td>{trip.kind === "kereta" ? "Kereta" : "Bus"}</td>
    <td className={css.num}>{trip.missingKm ? <span className={css.pillWarn}>Km belum diisi</span> : number(trip.km ?? 0)}</td>
    <td className={css.num}>{trip.kind === "bus" ? (trip.buses ?? "1, belum diisi") : "-"}</td>
    <td className={css.num}>{trip.kind === "kereta" ? `${trip.passengers ?? 0} (${trip.passengersFrom === "kursi" ? "kursi terdaftar" : "semua peserta"})` : "-"}</td>
    <td className={css.num}>{kg(trip.kg)}</td>
  </tr>;
}

export function KarbonAdmin({ data }: { data: CarbonAdminData }) {
  const { total, basis, participation } = data;
  const missingKm = data.trips.filter(trip => trip.missingKm).length;
  return <div className={css.wrap}>
    {data.partial && <div className={css.errorNote} role="alert">Sebagian data belum bisa dibaca. Muat ulang halaman, atau hubungi tim CoE bila tetap gagal.</div>}
    {data.demo && <div className={css.statusNote} role="status">Mode demo: rundown dan perjalanan memakai data contoh selama data asli belum ada.</div>}

    <section className={css.card} aria-labelledby="karbon-modul">
      <div className={css.cardHead}>
        <h2 className={css.cardTitle} id="karbon-modul">Modul Jejak karbon</h2>
        <span className={data.moduleOn ? css.pillOk : css.pillNeutral}>{data.moduleOn ? "Aktif" : "Nonaktif"}</span>
      </div>
      <p className={css.cardSub}>{data.moduleOn
        ? "Peserta melihat halaman Jejak karbon di aplikasi dan bisa menyimpan isian mereka."
        : "Peserta belum melihat Jejak karbon. Angka di halaman ini tetap dihitung."}</p>
      <div className={css.actionRow}><Go href={mainWamAdminPath.settings}>Atur di Pengaturan</Go></div>
    </section>

    {total
      ? <StatRow label="Jejak karbon acara">
        <StatCard label="Total acara" icon={<Leaf size={18} />} value={`${kg(total.kg)} kg CO₂e`} note={`${total.tonnes.toLocaleString("id-ID")} ton`} />
        <StatCard label="Perjalanan" value={`${kg(total.parts.perjalanan)} kg`} note={`${share(total.parts.perjalanan, total.kg)}% dari total`} />
        <StatCard label="Hotel" value={`${kg(total.parts.hotel)} kg`} note={`${share(total.parts.hotel, total.kg)}% dari total, ${total.hotelFrom === "tagihan" ? "dari tagihan" : "perkiraan"}`} />
        <StatCard label="Makan" value={`${kg(total.parts.makan)} kg`} note={`${share(total.parts.makan, total.kg)}% dari total`} />
        {total.parts.sampah > 0 && <StatCard label="Sampah" value={`${kg(total.parts.sampah)} kg`} note={`${share(total.parts.sampah, total.kg)}% dari total`} />}
      </StatRow>
      : <Empty icon={<Leaf size={26} aria-hidden />} title="Jejak karbon belum bisa dihitung" body="Angkanya muncul setelah peserta, kamar, perjalanan, atau jadwal makan terisi di Admin WAM." />}

    {basis && <section className={css.card} aria-labelledby="karbon-dasar">
      <h2 className={css.cardTitle} id="karbon-dasar">Dasar hitungan</h2>
      <dl className={own.facts}>
        <dt>Peserta</dt><dd>{basis.people.toLocaleString("id-ID")} orang</dd>
        <dt>Kamar</dt><dd>{basis.rooms > 0 ? `${basis.rooms} kamar × ${basis.nights} malam = ${basis.roomNights.toLocaleString("id-ID")} kamar-malam` : "Belum ada kamar terisi dari pembagian kamar HR"}</dd>
        <dt>Makan</dt><dd>{basis.portions.toLocaleString("id-ID")} porsi (sesi makan yang terbit × peserta)</dd>
        <dt>Perjalanan dihitung</dt><dd>{basis.trainLegs} kereta, {basis.busLegs} bus</dd>
        <dt>Bagian hotel</dt>
        <dd>{total?.hotelFrom === "tagihan"
          ? "Dari tagihan hotel: listrik, air, LPG, dan sampah."
          : "Perkiraan per kamar-malam. Setelah acara, isi keempat tagihan hotel di Info acara supaya angkanya memakai tagihan."}</dd>
      </dl>
      <div className={css.actionRow}><Go href={mainWamAdminPath.eventInfo}>Buka Info acara</Go></div>
    </section>}

    <section className={css.card} aria-labelledby="karbon-perjalanan">
      <div className={css.cardHead}>
        <h2 className={css.cardTitle} id="karbon-perjalanan">Perjalanan</h2>
        <Go href={mainWamAdminPath.travel}>Ubah km dan bus</Go>
      </div>
      <p className={css.cardSub}>Kereta dihitung per penumpang-km: kursi yang terdaftar, atau semua peserta bila kursinya belum ada. Bus dihitung per bus-km.</p>
      {missingKm > 0 && <div className={css.errorNote} role="status">{missingKm} langkah belum punya km, jadi belum ikut dihitung.</div>}
      {data.trips.length === 0
        ? <Empty icon={<TrainFront size={26} aria-hidden />} title="Belum ada kereta atau bus" body="Tambahkan langkah kereta atau bus beserta km-nya di menu Perjalanan." />
        : <div className={css.tableWrap}>
          <table className={css.table}>
            <thead><tr><th>Langkah</th><th>Jenis</th><th className={css.num}>Km</th><th className={css.num}>Bus</th><th className={css.num}>Penumpang</th><th className={css.num}>kg CO₂e</th></tr></thead>
            <tbody>{data.trips.map(trip => <TripRow key={trip.id} trip={trip} />)}</tbody>
          </table>
        </div>}
      {data.otherSteps > 0 && <p className={css.subText}>{data.otherSteps} langkah lain (kumpul, tiba, dan lainnya) tidak dihitung.</p>}
    </section>

    <section className={css.card} aria-labelledby="karbon-tambahan">
      <h2 className={css.cardTitle} id="karbon-tambahan">Tambahan dari panitia</h2>
      <p className={css.cardSub}>Makan, perjalanan, dan sampah di luar data acara. Diisi Panitia WAM di aplikasi: Monitoring, Jejak karbon. Dibagi rata ke semua peserta.</p>
      {data.extras.length === 0
        ? <p className={css.subText}>Belum ada catatan tambahan.</p>
        : <div className={css.tableWrap}>
          <table className={css.table}>
            <thead><tr><th>Catatan</th><th>Jumlah</th><th className={css.num}>kg CO₂e</th></tr></thead>
            <tbody>{data.extras.map(({ id, input }) => <tr key={id}>
              <td className={css.bold}>{input.note || KIND[input.kind]}</td>
              <td className={own.wrapCell}>{extraAmount(input)}</td>
              <td className={css.num}>{number(Math.round(extraKg(input) * 10) / 10)}</td>
            </tr>)}</tbody>
          </table>
        </div>}
    </section>

    <section className={css.card} aria-labelledby="karbon-isian">
      <div className={css.cardHead}>
        <h2 className={css.cardTitle} id="karbon-isian">Isian peserta</h2>
        <Go href={mainWamAdminPath.missions}>Poin karbon di Misi</Go>
      </div>
      {!participation
        ? <Empty icon={<Users size={26} aria-hidden />} title="Jumlah isian belum bisa dibaca" body="Muat ulang halaman. Bila tetap gagal, hubungi tim CoE." />
        : participation.storage === "waiting"
          ? <div className={css.statusNote} role="status">Penyimpanan isian peserta menunggu pembaruan sistem. Hubungi tim CoE.</div>
          : <>
            <p className={css.cardSub}><strong>{participation.filled} dari {participation.total} peserta</strong> sudah menyimpan isian Jejak karbon. {participation.byNavigator} di antaranya diisi oleh Navigator WAM.</p>
            <p className={css.subText}>Halaman ini hanya menampilkan jumlah, tanpa nama atau isian per orang. Poin karbon diatur di Misi, bagian Aturan poin.</p>
          </>}
    </section>

    <section className={css.card} aria-labelledby="karbon-faktor">
      <h2 className={css.cardTitle} id="karbon-faktor">Faktor emisi</h2>
      <p className={css.cardSub}>Faktor ini perkiraan, sama dengan yang dipakai halaman Jejak karbon peserta. Di sini hanya bisa dibaca.</p>
      <div className={css.tableWrap}>
        <table className={css.table}>
          <thead><tr><th>Sumber</th><th>Satuan</th><th className={css.num}>kg CO₂e</th></tr></thead>
          <tbody>{CARBON_ADMIN_FACTORS.map(factor => <tr key={factor.label}>
            <td className={css.bold}>{factor.label}</td>
            <td className={own.wrapCell}>{factor.unit}</td>
            <td className={css.num}>{number(factor.value)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
  </div>;
}

/** While the page is read: a block where each card will be. */
export function KarbonSkeleton() {
  return <div className={own.skel} role="status" aria-busy="true">
    <span className={own.srOnly}>Memuat jejak karbon</span>
    {[0, 1, 2, 3].map(index => <div key={index} className={own.skelCard} aria-hidden>
      <span className={`${own.skelBar} ${own.skelShort}`} />
      <span className={`${own.skelBar} ${index === 1 ? own.skelTall : ""}`} />
      <span className={own.skelBar} />
    </div>)}
  </div>;
}
