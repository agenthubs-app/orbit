// G2b #8 specimen. Call only after nsDesignFixtureOn("search") has been checked by the owning iOrbit mount.
import type { NsSearchLandingContext } from "../../../app/(app)/app/orbit-ns/global/NsSearchIOrbitLanding";
export async function nsGlobalSearchLandingFixture() {
 const {nsIOrbitDesignFixture}=await import("./iorbit");
 const vm=nsIOrbitDesignFixture("home");
 vm.groups=vm.groups.map(group=>({...group,rows:group.rows.map(row=>({...row,on:false}))}));
 const context:NsSearchLandingContext={on:true,label:{ja:"人脈 · 業界 製造業 · 12人",zh:"人脉 · 行业 制造业 · 12人",en:"Network · Manufacturing · 12 people"},people:[{id:"ns-ito",initial:"伊"},{id:"ns-suzuki",initial:"鈴"},{id:"ns-matsui",initial:"松"}],toggle:()=>undefined};
 return {vm,context,query:"製造業の販路を探している人"};
}
