"use client";

import { useState } from "react";
import { CircleCheck, ClipboardList, Search } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Avatar, Banner, EmptyState, List, ListRow, Sheet, SrOnly, Text, TextField } from "@/components/main-wam/ui";
import { searchAttendees } from "@/lib/main-wam/panitia/attendance";
import { count } from "@/lib/main-wam/panitia/format";
import { historyLine, runWhen, type GatherHistory, type GatherPersonHistory } from "@/lib/main-wam/titik";
import { EmptyBlock } from "../parts";
import shared from "../panitia.module.css";
import css from "./gather.module.css";

/** Rekap absen: everyone over every finished titik kumpul, who was recorded least first; a tap opens the person's list (owner, 2 Jan 2027). */
export function HistoryScreen({ data }: { data: GatherHistory }) {
  const [query, setQuery] = useState("");
  const [person, setPerson] = useState<GatherPersonHistory | null>(null);
  const { runs, people } = data;
  const found = searchAttendees(people, query);
  const marks = new Map(person?.marks.map(mark => [mark.runId, mark]));

  if (!data.migrated) return <ScreenContent><Banner tone="info" title="Menunggu pembaruan sistem">Rekap muncul setelah pembaruan sistem dijalankan.</Banner></ScreenContent>;
  if (!runs.length) return <ScreenContent><EmptyState icon={<ClipboardList />} title="Belum ada rekap">Rekap muncul setelah satu titik kumpul selesai.</EmptyState></ScreenContent>;
  return <ScreenContent>
    <div className={shared.summary}>
      <Text as="h2" variant="title">{`${count(runs.length)} titik selesai`}</Text>
      <Text variant="body-small" color="2">Yang paling jarang tercatat ada di atas. Tidak tercatat belum tentu tidak hadir: HP bisa mati, GPS tidak terbaca, atau izin lokasi ditolak.</Text>
    </div>
    <div className={shared.tools}>
      <TextField label={<SrOnly>Cari nama</SrOnly>} className={shared.noLabel} search icon={<Search />} placeholder="Cari nama" value={query} onChange={event => setQuery(event.target.value)} type="search" enterKeyHint="search" autoComplete="off" />
      {found.length > 0
        ? <List label="Rekap per orang">{found.map(item => <ListRow key={item.id} leading={<Avatar name={item.name} photo={item.photo} />} title={item.name} sub={`Tercatat ${count(item.arrived)} dari ${count(runs.length)}`} onClick={() => setPerson(item)} />)}</List>
        : <EmptyBlock icon={<Search />} title="Tidak ada nama yang cocok." level={3} />}
    </div>
    <Sheet open={!!person} onClose={() => setPerson(null)} title={person?.name ?? ""}>
      {person && <div className={css.form}>
        <p className={css.note}>{`${person.department}. Tercatat ${count(person.arrived)} dari ${count(runs.length)} titik.`}</p>
        <List label={`Riwayat ${person.name}`}>{runs.map(run => {
          const mark = marks.get(run.id)!;
          return <ListRow key={run.id} title={run.name} sub={<>{runWhen(run)}<br />{mark.arrivedAt ? `Tercatat ${historyLine(mark)}` : `Tidak tercatat. ${historyLine(mark)}`}</>} chevron={false}
            trailing={mark.arrivedAt ? <CircleCheck className={shared.ok} role="img" aria-label="Tercatat" /> : undefined} />;
        })}</List>
      </div>}
    </Sheet>
  </ScreenContent>;
}
