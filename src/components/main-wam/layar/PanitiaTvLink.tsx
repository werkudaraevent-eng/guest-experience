import type { LayarGame } from "@/lib/main-wam/layar";
import { layarLinks } from "@/lib/server/main-wam/layar";
import { LiveLink } from "./LiveLink";
import { TvLink } from "./TvLink";

/** The layar TV button of one game's control page. Without a link (no secret, or it could not be read) the panitia get Lihat live inside the app instead. */
export async function PanitiaTvLink({ game }: { game: LayarGame }) {
  const links = await layarLinks().catch(() => []);
  const path = links.find(link => link.game === game)?.path;
  return path ? <TvLink path={path} /> : <LiveLink game={game} />;
}
