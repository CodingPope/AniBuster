export type ShareResult = "shared" | "copied" | "saved" | "cancelled";

export function saveImage(image: File) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(image);
  link.download = image.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000); // some browsers read it after the click
}

/** Opens the device's share menu. Browsers that can't share images get it copied instead, or saved if that's blocked. */
export async function shareImage(image: File, text: string): Promise<ShareResult> {
  const data = { files: [image], text };
  if (navigator.canShare?.(data)) {
    try {
      await navigator.share(data);
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ [image.type]: image })]);
    return "copied";
  } catch {
    saveImage(image);
    return "saved";
  }
}
