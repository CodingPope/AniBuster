import { copyText } from "./copyText";

export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

/** Opens the device's share menu. Browsers without one get the text copied instead. */
export async function shareText(data: { title: string; text: string; url: string }, container: HTMLElement): Promise<ShareResult> {
  if (navigator.share) {
    try {
      await navigator.share(data);
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  return (await copyText(`${data.text}\n${data.url}`, container)) ? "copied" : "failed";
}
