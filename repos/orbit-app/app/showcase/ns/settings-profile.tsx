import { Redirect, useLocalSearchParams } from 'expo-router';
import { showcaseEnabled } from '../../../src/components/ui/showcase';
import { spCopy } from '../../../src/ns/pages/settings/ns-settings-profile-model';
import { useOrbitLocale } from '../../../src/i18n/OrbitLocaleContext';
import { NsSettingsIndexView } from '../../../src/ns/pages/settings/NsSettingsIndexView';
import { NsProfileView } from '../../../src/ns/pages/settings/NsProfileView';
import { NsProfileEditView } from '../../../src/ns/pages/settings/NsProfileEditView';
import { SP_EDIT_DRAFT, SP_EDIT_ERROR_DRAFT, SP_PROFILE, SP_PROFILE_EMPTY, SP_SELF } from '../../../fixtures/ns-settings-profile-mobile';
const noop = () => undefined;
// G2 像素门禁：overlays-settings-mobile 43–48（?board=43..48，&y= 初始滚动），开发包 / TestFlight 才有。
export default function NsSettingsProfileShowcase() {
  const params = useLocalSearchParams<{ board?: string; y?: string }>();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  return <Fixture key={`${params.board ?? '43'}-${params.y ?? 0}`} board={Number(params.board ?? 43)} y={Number(params.y ?? 0)} />;
}
function Fixture({ board, y }: { board: number; y: number }) {
  const { language } = useOrbitLocale();
  if (board === 43) return <NsSettingsIndexView language={language} self={SP_SELF} tier="Free" onBack={noop} onOpen={noop} onSelf={noop} onLogout={noop} y={y} />;
  if (board === 44 || board === 45) return <NsProfileView language={language} vm={board === 45 ? SP_PROFILE_EMPTY : SP_PROFILE} actions={{ onBack: noop, onEdit: noop, onAvatar: noop, onSuggestions: noop, onAttendingAll: noop, onHostedAll: noop, onInvite: noop }} y={y} />;
  if (board >= 46 && board <= 48) {
    const err = board === 47;
    return <NsProfileEditView language={language} draft={err ? SP_EDIT_ERROR_DRAFT : SP_EDIT_DRAFT} vm={SP_PROFILE} patch={noop} onTags={noop} onCancel={noop} onSave={noop} canSave={!err}
      errors={err ? { name: true, saveFailed: spCopy(language).saveFailed } : {}} bioCount={err ? { used: 92, limit: 80 } : { used: 56, limit: 80 }} designFocus={board === 46 || board === 48}
      discarding={board === 48} onKeepEditing={noop} onDiscard={noop} y={y} />;
  }
  return null;
}
