import { profileDraftOf, type ProfilePreview } from "../src/ns/pages/host-profiles/profile-model";
import { consoleFixture } from "./ns-host-console-mobile";

const event = consoleFixture(47).data.event;
const previewBio = "日本で起業する中国出身の創業者と、日中のスタートアップを応援する投資家・事業会社をつなぐ協会です。";

export const hostProfilesFixture: ProfilePreview = {
  name: "日中创新创业协会", slug: "nicchu", visibility: "public",
  bio: `${previewBio}毎月、東京で交流会を開いています。`, previewBio,
  followers: 214, events: 12,
  upcoming: [
    { title: event.title, when: "12/6（土）18:30 · 勝どき", cover: event.coverUrl ?? "" },
    { title: "越境 EC 勉強会 #8", when: "12/13（土）14:00 · オンライン",
      cover: "https://images.pexels.com/photos/31558042/pexels-photo-31558042.jpeg?auto=compress&cs=tinysrgb&w=800" },
  ],
  otherPages: [{ name: "越境 EC 勉強会", slug: "ec-benkyokai", events: 8 }],
};

export const hostProfilesEditFixture = {
  ...profileDraftOf(null),
  displayName: hostProfilesFixture.name,
  slug: hostProfilesFixture.slug,
  visibility: hostProfilesFixture.visibility,
  bio: hostProfilesFixture.bio,
};
