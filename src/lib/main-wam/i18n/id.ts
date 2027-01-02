import { idCeklis } from "./id/ceklis";
import { idCommon } from "./id/common";
import { idDemo } from "./id/demo";
import { idKarbonPanduan } from "./id/karbon-panduan";
import { idKuis } from "./id/kuis";
import { idModul } from "./id/modul";
import { idMisi } from "./id/misi";
import { idMisiAturan } from "./id/misi-aturan";
import { idMisiDeteksi } from "./id/misi-deteksi";
import { idMomenEditor } from "./id/momen-editor";
import { idMomen } from "./id/momen";
import { idMomenViewer } from "./id/momen-viewer";
import { idNotifikasiHp } from "./id/notifikasi-hp";
import { idPanitiaKirim } from "./id/panitia-kirim";
import { idPeserta } from "./id/peserta";
import { idTablet } from "./id/tablet";
import { idFotografer } from "./id/fotografer";
import { idUnduh } from "./id/unduh";
import { idPeta } from "./id/peta";
import { idPilihan } from "./id/pilihan";
import { idMakan } from "./id/makan";
import { idPoin } from "./id/poin";
import { idNavigator } from "./id/navigator";
import { idNavigatorCatatan } from "./id/navigator-catatan";
import { idNavigatorKarbon } from "./id/navigator-karbon";
import { idPanitiaKarbon } from "./id/panitia-karbon";
import { idDresscode } from "./id/dresscode";
import { idMejaAward } from "./id/meja-award";
import { idKelompokFoto } from "./id/kelompok-foto";
import { idTanya } from "./id/tanya";
import { idOlympics } from "./id/olympics";
import { idPasar } from "./id/pasar";
import { idAiLab } from "./id/ai-lab";
import { idTempat } from "./id/tempat";
import { idTitik } from "./id/titik";
import { idKaraoke } from "./id/karaoke";

/*
 * Main WAM's texts in Indonesian: the source of every text and the language every screen is written
 * in (docs/main-wam/KIT.md, "Bahasa"). Split by area so agents do not edit the same file; the keys
 * are `area.name`. en.ts holds the same keys in English (a test keeps them the same). Never change
 * an Indonesian text here without changing the tests that read it.
 */
export const id = { ...idCommon, ...idPeserta, ...idMomen, ...idMomenViewer, ...idModul, ...idDemo, ...idKuis, ...idCeklis, ...idMisi, ...idMisiAturan, ...idMisiDeteksi, ...idMomenEditor, ...idTablet, ...idPanitiaKirim, ...idNotifikasiHp, ...idKarbonPanduan, ...idFotografer, ...idUnduh, ...idPeta, ...idPilihan, ...idMakan, ...idPoin, ...idNavigator, ...idNavigatorCatatan, ...idNavigatorKarbon, ...idPanitiaKarbon, ...idDresscode, ...idKelompokFoto, ...idMejaAward, ...idTanya, ...idOlympics, ...idPasar, ...idAiLab, ...idTempat, ...idTitik, ...idKaraoke } as const;

export type MessageKey = keyof typeof id;
