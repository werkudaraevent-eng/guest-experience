import { ScreenContent } from "@/components/main-wam/shell";
import { Card, List, Skeleton, SkeletonGroup } from "@/components/main-wam/ui";
import peserta from "@/components/main-wam/peserta/peserta.module.css";

/** Jejak karbon peserta (Navigator WAM) while it loads: the summary card with its bar, the search, then a card of rows. */
export function NavigatorCarbonSkeleton() {
  return <ScreenContent>
    <SkeletonGroup label="Memuat daftar peserta" className={peserta.skeletonStack}>
      <Card>
        <Skeleton width="35%" />
        <Skeleton shape="title" width="70%" />
        <Skeleton width="80%" />
        <Skeleton shape="block" height={8} />
      </Card>
      <Skeleton shape="block" height={48} />
      <List>
        {[0, 1, 2, 3].map(row => <div key={row} className={peserta.skeletonListRow}>
          <Skeleton shape="circle" width={40} height={40} />
          <span><Skeleton width="55%" /><Skeleton width="35%" /></span>
        </div>)}
      </List>
    </SkeletonGroup>
  </ScreenContent>;
}
