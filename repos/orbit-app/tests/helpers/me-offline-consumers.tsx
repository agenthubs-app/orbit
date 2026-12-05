import { MyPageScreen } from "../fixtures/legacy-me/MyPageScreen";
const active = () => true;
export function MeOfflineConsumer() { return <MyPageScreen scopeKey="offline-harness" isScopeCurrent={active} />; }
