"use client";

import { useState } from "react";
import { CalendarDays, Camera, Check, Leaf } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, IconBox, List, ListRow, Pill, useToast } from "@/components/main-wam/ui";
import { SAMPLE_INTERN_TASKS } from "@/lib/main-wam/sample-v2";
import { mainWamPath } from "@/lib/routes";
import css from "../game/game.module.css";

/** Beranda Intern (FigCraft C10): tidak ikut game & kelompok, membantu panitia, foto, dan jejak karbon. */
export function InternScreen({ name }: { name: string }) {
  const [tasks, setTasks] = useState(SAMPLE_INTERN_TASKS);
  const toast = useToast();

  function toggleTask(id: string) {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, done: !t.done } : t));
    toast.show({ text: "Status tugas diperbarui", tone: "success" });
  }

  const nextTask = tasks.find(t => !t.done) ?? tasks[0];
  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.card}>
          <span className={css.kicker}>INTERN · KRU WAM 2026</span>
          <h2 className={css.heading}>Halo, {name}</h2>
          <p className={css.body}>Tugas berikutnya: <b>{nextTask.title}</b> ({nextTask.time} · {nextTask.place}).</p>
        </section>

        <List>
          <ListRow leading={<IconBox icon={<CalendarDays />} />} title="Lihat semua jadwal" sub="Agenda lengkap beserta penanda Tugasmu" href={mainWamPath.agenda()} />
          <ListRow leading={<IconBox icon={<Camera />} />} title="Unggah foto dokumentasi" sub="Foto langsung masuk ke Momen" href={mainWamPath.camera()} />
          <ListRow leading={<IconBox icon={<Leaf />} tone="emisi" />} title="Isi jejak karbon" sub="Bantu pendataan karbon peserta" href="/wam2026/kelola/karbon" />
        </List>

        <Banner tone="info">Intern tidak mengikuti game dan tidak masuk kelompok. Skor game terkunci sampai Award Night.</Banner>

        <p className={css.kicker}>JADWAL KRU HARI INI</p>
        {tasks.map(task => (
          <button
            key={task.id}
            type="button"
            className={css.card}
            onClick={() => toggleTask(task.id)}
            style={{ textAlign: "left", cursor: "pointer" }}
          >
            <div className={css.row}>
              <div>
                <p className={css.kicker}>{task.time} sampai {task.end} · TUGASMU</p>
                <p className={css.heading}>{task.title}</p>
                <p className={css.body}>{task.place}</p>
              </div>
              <Pill tone={task.done ? "success" : "warning"}>
                {task.done && <Check size={14} aria-hidden />}
                {task.done ? "Selesai" : "Belum"}
              </Pill>
            </div>
          </button>
        ))}
      </div>
    </ScreenContent>
  );
}
