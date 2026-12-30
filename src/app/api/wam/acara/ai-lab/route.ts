import { labConfirmSchema, labRemoveSchema, labStartSchema } from "@/lib/main-wam/ai-lab";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { confirmLabUpload, labView, removeLabFile, startLabUpload } from "@/lib/server/main-wam/ai-lab";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { requirePasar } from "@/lib/server/main-wam/pasar";
import { limitPerson } from "@/lib/server/main-wam/peserta/limit";

export const dynamic = "force-dynamic";

/** Not found while the spill is closed, but for Panitia WAM. */
async function open() {
  const context = await requireMainWamApi();
  await requirePasar(context);
  return context;
}

/** GET: the opening hours and my kelompok's files. */
export async function GET() {
  return handle(async () => success(await labView(await open(), new Date()), "File dimuat."));
}

/** POST {name, size}: where to put the file, only while uploads are open. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await open();
    checkOrigin(request);
    const input = validate(labStartSchema, await readJson(request, 2_000));
    await limitPerson("ai-lab-unggah", context.viewer.id, 40);
    return success(await startLabUpload(context, input, new Date()), "Siap mengunggah.");
  });
}

/** PUT {name, size, key, token}: it is uploaded; check it and list it. */
export async function PUT(request: Request) {
  return handle(async () => {
    const context = await open();
    checkOrigin(request);
    const input = validate(labConfirmSchema, await readJson(request, 2_000));
    return success(await confirmLabUpload(context, input, new Date()), "File masuk.");
  });
}

/** DELETE {id}: one file of my kelompok, only while uploads are open. */
export async function DELETE(request: Request) {
  return handle(async () => {
    const context = await open();
    checkOrigin(request);
    const { id } = validate(labRemoveSchema, await readJson(request, 500));
    return success(await removeLabFile(context, id, new Date()), "File dihapus.");
  });
}
