"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { DirectionsIcon } from "@/components/main-wam/peta/icons";
import { ScreenContent } from "@/components/main-wam/shell";
import { Button, Pill } from "@/components/main-wam/ui";
import { directionsUrl } from "@/lib/main-wam/peta/link";
import type { VenueGuide, VenuePhoto } from "@/lib/main-wam/tempat";
import { VenueGallery } from "./VenueGallery";
import css from "./hotel.module.css";

/*
 * The hotel's own page (owner, 31 Dec 2026: "agar bisa tau tempat kita menginap"): photos, what it is and the way there,
 * chips to each part, then the parts: where to eat, rooms, facilities, rides. A row says where a thing is (its floor) and
 * whether it is free. All of it is data (mw_venues.sections). Opened from Saya and from the hotel's sheet.
 */
export function HotelScreen({ hotel }: { hotel: VenueGuide }) {
  const t = useT();
  const [lost, setLost] = useState<readonly string[]>([]);
  const lose = (src: string) => setLost(list => list.includes(src) ? list : [...list, src]);
  const shown = (photos: VenuePhoto[]) => photos.filter(photo => !lost.includes(photo.src));
  // A photo that a section shows is not at the top too.
  const inSections = new Set(hotel.sections.flatMap(section => section.photos.map(photo => photo.src)));
  const goal = hotel.address ? `${hotel.name}, ${hotel.address}` : hotel.name;
  return <ScreenContent>
    <VenueGallery name={hotel.name} photos={shown(hotel.photos).filter(photo => !inSections.has(photo.src))} onLost={lose} page />
    <header className={css.lead}>
      <h2 className={css.name}>{hotel.name}</h2>
      {hotel.address && <p className={css.address}>{hotel.address}</p>}
      <p className={css.about}>{hotel.about}</p>
      <Button variant="secondary" icon={<DirectionsIcon />} href={directionsUrl({ name: goal }, "driving")} external block aria-label={t("tempat.directionsTo", { name: hotel.name })}>{t("tempat.directions")}</Button>
    </header>
    <nav className={css.jump} aria-label={t("hotel.jump")}>
      {hotel.sections.map(section => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}
    </nav>
    {hotel.sections.map(section => <section key={section.id} id={section.id} className={css.section} aria-labelledby={`hotel-${section.id}`}>
      <h2 id={`hotel-${section.id}`} className={css.title}>{section.title}</h2>
      {section.note && <p className={css.note}>{section.note}</p>}
      <VenueGallery name={section.title} photos={shown(section.photos)} onLost={lose} page hint={false} />
      {section.items.length > 0 && <ul className={css.items}>
        {section.items.map((item, index) => <li key={index} className={css.item}>
          <span className={css.itemHead}>
            <b className={css.itemName}>{item.name}</b>
            {item.cost && <Pill tone={item.cost === "gratis" ? "success" : "neutral"}>{t(item.cost === "gratis" ? "hotel.free" : "hotel.paid")}</Pill>}
          </span>
          {item.where && <span className={css.where}><MapPin aria-hidden />{item.where}</span>}
          {item.detail && <span className={css.detail}>{item.detail}</span>}
        </li>)}
      </ul>}
    </section>)}
  </ScreenContent>;
}
