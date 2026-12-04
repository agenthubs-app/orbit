import { File } from "expo-file-system";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { launchImageLibraryAsync } from "expo-image-picker";
import { Image } from "react-native";

import { COVER_TRANSFER_TARGET, validateImage, type EventImage } from "./host-create-api";
import type { CoverSize } from "./host-create-cover-focus";

export type PickedImage = EventImage & CoverSize & { uri: string };
type ImageProblem = "coverType" | "coverTooLarge" | "imageUnreadable";
const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif",
};

export async function pickImage(maxBytes: number): Promise<{ image: PickedImage } | { problem: ImageProblem } | null> {
  try {
    const selection = await launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, exif: false });
    if (selection.canceled) return null;
    const asset = selection.assets[0];
    if (!asset) return { problem: "imageUnreadable" };
    const source = new File(asset.uri);
    if (Math.max(source.size, asset.fileSize ?? 0) > maxBytes) return { problem: "coverTooLarge" };

    const name = asset.fileName ?? asset.uri.split("/").pop() ?? "cover";
    const mime = asset.mimeType?.toLowerCase();
    const mimeType = mime === "image/jpg" || mime === "image/pjpeg" ? "image/jpeg"
      : mime && Object.values(MIME_BY_EXT).includes(mime) ? mime : MIME_BY_EXT[name.split(".").pop()?.toLowerCase() ?? ""] ?? "";
    const image = { name, mimeType, uri: asset.uri, bytes: await source.bytes() };
    const problem = validateImage(image, maxBytes);
    if (problem) return { problem };
    const longest = Math.max(asset.width, asset.height);
    if (image.bytes.length < COVER_TRANSFER_TARGET && longest <= 2400) {
      const size = asset.width && asset.height ? { width: asset.width, height: asset.height }
        : await new Promise<CoverSize>(resolve => {
          Image.getSize(asset.uri, (width, height) => resolve({ width, height }), () => resolve({ width: 0, height: 0 }));
        });
      return { image: { ...image, ...size } };
    }

    // Match the Web upload target so multipart fits the deployed request limit.
    let edge = Math.min(2400, longest || 2400);
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const result = await manipulateAsync(asset.uri, [{ resize: asset.width >= asset.height ? { width: edge } : { height: edge } }],
        { compress: 0.85, format: SaveFormat.JPEG });
      const bytes = await new File(result.uri).bytes();
      if (bytes.length < COVER_TRANSFER_TARGET) {
        return { image: { bytes, mimeType: "image/jpeg", name: `${name.replace(/\.[^.]+$/u, "") || "cover"}.jpg`,
          uri: result.uri, width: result.width, height: result.height } };
      }
      edge = Math.max(1, Math.round(edge * 0.8));
    }
    return { problem: "coverTooLarge" };
  } catch {
    return { problem: "imageUnreadable" };
  }
}
