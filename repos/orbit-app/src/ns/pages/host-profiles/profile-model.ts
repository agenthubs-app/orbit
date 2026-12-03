import { e4Copy } from "../host-setup/settings-copy";

export type ProfileVisibility = "public" | "link_only";

export type ProfilePreview = {
  name: string;
  slug: string;
  bio: string;
  previewBio: string;
  visibility: ProfileVisibility;
  followers: number;
  events: number;
  otherPages: readonly { name: string; slug: string; events: number }[];
  upcoming: readonly { title: string; when: string; cover: string }[];
};

export function profileVisibilityLabel(visibility: ProfileVisibility, language: string) {
  return e4Copy(language)(visibility === "public" ? "hostNs.profiles.public" : "hostNs.profiles.linkOnly");
}
