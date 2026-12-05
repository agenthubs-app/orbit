import { useRouter } from "expo-router";
import { useEffect } from "react";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { useToast } from "../../../components/ui/Toast";
import { useAccountSignOut } from "../../../screens/me/useAccountSignOut";
import { NsAvatarMenu, type AvatarMenuPerson } from "./NsAvatarMenu";

export default function NsLiveAvatarMenu({ initial, seed, choice, visible, onClose }: Pick<AvatarMenuPerson, "initial" | "seed" | "choice"> & {
  visible: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { user } = useOrbitAuthSession();
  const logout = useAccountSignOut();
  const toast = useToast();
  useEffect(() => {
    if (logout.error) toast.error(logout.error);
  }, [logout.error, toast]);
  return (
    <NsAvatarMenu visible={visible} onClose={onClose}
      person={{ name: user?.name?.trim() ?? "", email: user?.email, initial, seed, choice }}
      onProfile={() => router.push("/profile")}
      onHomeEdit={() => router.navigate("/home?edit=1")}
      onSettings={() => router.push("/settings")}
      onSignOut={() => void logout.signOut()} busy={logout.busy} />
  );
}
