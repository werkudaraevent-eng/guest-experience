import { notFound } from "next/navigation";
import { Bell, CheckCircle2, Clock, Info, MapPin, Settings } from "lucide-react";
import { ProfilePhoto } from "@/components/pra-wam/ProfilePhoto";
import akun from "@/components/pra-wam/akun.module.css";
import { Avatar } from "@/components/pra-wam/Avatar";
import { WamFrame } from "@/components/pra-wam/WamFrame";
import { CarbonHome } from "@/components/pra-wam/carbon/CarbonHome";
import { SeasonGreeting } from "@/components/pra-wam/season/SeasonGreeting";
import { Snowfall } from "@/components/pra-wam/season/Snowfall";
import { SAMPLE_CARBON_SETUP } from "@/lib/pra-wam/carbon-sample";
import base from "@/components/pra-wam/pra-wam.module.css";
import own from "@/components/pra-wam/desktop/home.module.css";
import { WheelIcon } from "@/components/pra-wam/tree/WheelIcon";

export const dynamic = "force-dynamic";

/*
 * Layout check for the theme "Natal & Tahun Baru" (3 Des 2026) with made-up data, without signing
 * in: a Beranda in the app's frame, snow falling as it opens. ?tema=terang for the light mode;
 * ?halaman=profil for Profil (the same layout as /wam/account); ?sesi=pohon for the card of the
 * Christmas Tree Lighting session (its button opens the wheel page).
 */
export default async function DevNatalPage({ searchParams }: { searchParams: Promise<{ tema?: string; halaman?: string; sesi?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const query = await searchParams;
  const light = query.tema === "terang";
  const profile = <div className={akun.profile}>
    <header className={`${base.head} ${akun.headRow}`}>
      <div><h1>Profil</h1><p>Satu akun untuk Pra WAM dan WAM 2026</p></div>
      <span className={akun.gear} aria-label="Pengaturan"><Settings aria-hidden /></span>
    </header>
    <div className={akun.profileGrid}>
      <section className={akun.group} aria-labelledby="profil-nama">
        <div className={akun.hero}>
          <div className={akun.heroPhoto}><ProfilePhoto name="Rani Contoh" photo={null} /></div>
          <h2 id="profil-nama" className={akun.heroName}>Rani Contoh</h2>
          <p className={akun.heroMeta}>Staf · Departemen Contoh</p>
          <ul className={akun.heroPills} aria-label="Peran"><li className={base.pill}>Peserta</li></ul>
        </div>
        <ul className={akun.units} aria-label="Unit"><li className={akun.unit}><span className={akun.unitText}><strong>Departemen Contoh</strong><small>Staf</small></span></li></ul>
      </section>
      <section aria-labelledby="data-diri">
        <h2 id="data-diri" className={akun.groupTitle}>Data diri</h2>
        <dl className={`${akun.group} ${akun.list}`}>
          {[["Nama lengkap", "Rani Contoh"], ["Nama panggilan", "Rani"], ["Departemen", "Departemen Contoh"], ["Jabatan", "Staf"], ["Email masuk", "rani@contoh.test"]].map(([label, value]) =>
            <div key={label} className={akun.item}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <p className={akun.groupNote}><Info aria-hidden />Data ini mengikuti Data karyawan dari HR. Email masuk diatur oleh admin WAM.</p>
      </section>
    </div>
    <p className={akun.footer}>Journey by Werkudara</p>
  </div>;
  return <div data-wam-look="natal" data-wam-theme={light ? "light" : "dark"}>
    <style>{`body{background:${light ? "#F3F7FB" : "#081526"}}`}</style>
    <WamFrame member={{ id: "dev", name: "Rani Contoh", nickname: "Rani", department: "Departemen Contoh", roles: [], photo: null }} unread={2} waiting={0} phaseLabel="Pra WAM">
      {query.halaman === "profil" ? profile : <div className={own.home}><div className={own.col}>
        <header className={own.homeHead}>
          <span className={`${own.homeAvatar} ${own.phoneOnly}`}><Avatar name="Rani Contoh" photo={null} size="md" decorative /></span>
          <div className={own.homeTitle}>
            <h1 className={own.greet}><span className={own.hello}>Selamat pagi · Kam, 3 Des</span><span className={own.greetName}>Rani Contoh</span></h1>
          </div>
          <span className={`${base.iconButton} ${own.homeBell} ${own.phoneOnly}`}><Bell aria-hidden /><span className={base.iconDot} /></span>
        </header>
        <SeasonGreeting />
        {query.sesi === "pohon" ? <section className={base.hero} aria-label="Berikutnya: Christmas Tree Lighting">
          <div className={base.heroTop}><span>Berikutnya · Sesi</span><span>45 menit lagi</span></div>
          <h2>Christmas Tree Lighting</h2>
          <span className={base.heroLine}><Clock aria-hidden />15.00–17.00 WIB</span>
          <span className={base.heroLine}><MapPin aria-hidden />Kantor Werkudara</span>
          <span className={`${base.heroButton} ${own.wide}`}><WheelIcon size={20} />Putar roda</span>
        </section> : <section className={base.hero} aria-label="Berikutnya: Forum evaluasi (contoh)">
          <div className={base.heroTop}><span>Berikutnya · Forum</span><span>45 menit lagi</span></div>
          <h2>Forum evaluasi departemen (contoh)</h2>
          <span className={base.heroLine}><Clock aria-hidden />09.00–11.00 WIB</span>
          <span className={base.heroLine}><MapPin aria-hidden />Ruang Vasuki</span>
          <span className={`${base.heroButton} ${own.wide}`}><CheckCircle2 size={20} aria-hidden />Saya hadir</span>
        </section>}
        <CarbonHome setup={SAMPLE_CARBON_SETUP} occupants={2} travel={null} />
      </div></div>}
    </WamFrame>
    <Snowfall />
  </div>;
}
