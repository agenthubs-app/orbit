import type { HostT } from "../../../screens/host/host-model";
import type { peopleCopy } from "./people-copy";

export function operationPeopleLabels(copy: ReturnType<typeof peopleCopy>, t: HostT) {
  return {
    title: copy("hostNs.people.title"),
    planned: copy("hostNs.people.planned"),
    open: copy("hostNs.people.open"),
    list: copy("hostNs.people.sampleList"),
    sample: copy("hostNs.people.sample"),
    menu: t("pMoreMenu"),
    empty: t("pNone"),
    cells: (n: number) => copy("hostNs.people.cells", { n }),
    settings: copy("hostNs.people.settings"),
    person: { answers: t("pdHostAnswers"), profile: t("pdProfile"), matching: t("pdMatching") },
  };
}
