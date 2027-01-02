import { enCeklis } from "./en/ceklis";
import { enCommon } from "./en/common";
import { enDemo } from "./en/demo";
import { enKarbonPanduan } from "./en/karbon-panduan";
import { enKuis } from "./en/kuis";
import { enModul } from "./en/modul";
import { enMisi } from "./en/misi";
import { enMisiAturan } from "./en/misi-aturan";
import { enMisiDeteksi } from "./en/misi-deteksi";
import { enMomenEditor } from "./en/momen-editor";
import { enMomen } from "./en/momen";
import { enMomenViewer } from "./en/momen-viewer";
import { enNotifikasiHp } from "./en/notifikasi-hp";
import { enPanitiaKirim } from "./en/panitia-kirim";
import { enPeserta } from "./en/peserta";
import { enTablet } from "./en/tablet";
import type { MessageKey } from "./id";
import { enFotografer } from "./en/fotografer";
import { enUnduh } from "./en/unduh";
import { enPeta } from "./en/peta";
import { enPilihan } from "./en/pilihan";
import { enMakan } from "./en/makan";
import { enPoin } from "./en/poin";
import { enNavigator } from "./en/navigator";
import { enNavigatorCatatan } from "./en/navigator-catatan";
import { enNavigatorKarbon } from "./en/navigator-karbon";
import { enPanitiaKarbon } from "./en/panitia-karbon";
import { enDresscode } from "./en/dresscode";
import { enMejaAward } from "./en/meja-award";
import { enKelompokFoto } from "./en/kelompok-foto";
import { enTanya } from "./en/tanya";
import { enOlympics } from "./en/olympics";
import { enPasar } from "./en/pasar";
import { enAiLab } from "./en/ai-lab";
import { enTempat } from "./en/tempat";
import { enTitik } from "./en/titik";
import { enKaraoke } from "./en/karaoke";

/*
 * Main WAM's texts in English: a translation of id.ts with exactly the same keys and the same
 * `{variables}` (src/lib/main-wam/i18n/i18n.test.ts checks). Fixed terms: Home, Agenda, Moments, Me;
 * Group; Check in; Mosaic; Silent Meeting; Awarding. Texts that admins write (session titles,
 * announcements, guides) are never in here.
 */
export const en: Record<MessageKey, string> = { ...enCommon, ...enPeserta, ...enMomen, ...enMomenViewer, ...enModul, ...enDemo, ...enKuis, ...enCeklis, ...enMisi, ...enMisiAturan, ...enMisiDeteksi, ...enMomenEditor, ...enTablet, ...enPanitiaKirim, ...enNotifikasiHp, ...enKarbonPanduan, ...enFotografer, ...enUnduh, ...enPeta, ...enPilihan, ...enMakan, ...enPoin, ...enNavigator, ...enNavigatorCatatan, ...enNavigatorKarbon, ...enPanitiaKarbon, ...enDresscode, ...enKelompokFoto, ...enMejaAward, ...enTanya, ...enOlympics, ...enPasar, ...enAiLab, ...enTempat, ...enTitik, ...enKaraoke };
