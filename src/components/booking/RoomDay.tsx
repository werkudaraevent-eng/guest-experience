"use client";

import { RoomCardList } from "@/components/pra-wam/DayRooms";
import { roomKeptFrom, type Booking, type Room } from "@/lib/pra-wam/appraisal";
import { roomCards } from "@/lib/pra-wam/room-card";
import { useRoomBooking } from "./RoomBooking";

/**
 * One day's rooms as Pra WAM's room cards, with Book on every room this person can still take that
 * day; a room kept for other departments says so and has no Book.
 */
export function RoomDay({ date, rooms, bookings, departments, now, canBook }: { date: string; rooms: Room[]; bookings: Booking[]; departments: string[]; now: string; canBook: boolean }) {
  const { book } = useRoomBooking();
  const cards = roomCards(rooms, bookings, date, new Date(now)).map(card => {
    const kept = roomKeptFrom(card.room, departments);
    const over = card.left === "Penuh" || card.left === "Sudah lewat";
    return kept || over ? { ...card, left: kept && !over ? kept : card.left, room: { ...card.room, bookable: false } } : card;
  });
  return <RoomCardList cards={cards} book={canBook ? room => book({ date, room }) : null} />;
}
