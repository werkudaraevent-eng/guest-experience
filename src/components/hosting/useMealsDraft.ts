"use client";

import { useRef, useState } from "react";
import { MEAL_LIMITS, moveItem, NO_MEAL, settleMeals, type MealOption } from "@/lib/hosting/meals";

/** One option while it is being edited: `id` keeps its place on screen, `key` is empty for a new one until it is saved. */
export type MealDraft = { id: string; key: string; name: string; description: string };

/**
 * The meal options being edited, the same in Admin Hosting and in the app's short Admin (10 Dec 2026):
 * rename, describe, move up or down, remove (never "no meal"), add one at the end. `problem` says why
 * it cannot be saved yet; `result()` is the list as it will be kept (a new option gets its key there).
 */
export function useMealsDraft(initial: readonly MealOption[]) {
  const counter = useRef(0);
  const fresh = () => `baru-${++counter.current}`;
  const [list, setList] = useState<MealDraft[]>(() => initial.map(meal => ({ id: meal.key, ...meal })));
  const change = (id: string, patch: Partial<Pick<MealDraft, "name" | "description">>) => setList(current => current.map(item => item.id === id ? { ...item, ...patch } : item));
  const move = (index: number, step: -1 | 1) => setList(current => moveItem(current, index, step));
  const remove = (id: string) => setList(current => current.filter(item => item.id !== id || item.key === NO_MEAL));
  const add = () => { const id = fresh(); setList(current => current.length >= MEAL_LIMITS.count ? current : [...current, { id, key: "", name: "", description: "" }]); };
  const names = list.map(item => item.name.replace(/\s+/g, " ").trim().toLowerCase());
  const problem = names.some(name => !name) ? "Isi nama setiap pilihan, atau hapus yang kosong."
    : names.some((name, index) => names.indexOf(name) !== index) ? "Ada dua pilihan dengan nama yang sama."
      : null;
  const result = () => settleMeals(list.map(({ key, name, description }) => ({ key: key || undefined, name, description })));
  const changed = JSON.stringify(list.map(({ key, name, description }) => ({ key, name, description }))) !== JSON.stringify(initial.map(({ key, name, description }) => ({ key, name, description })));
  return { list, change, move, remove, add, problem, result, changed, full: list.length >= MEAL_LIMITS.count };
}
