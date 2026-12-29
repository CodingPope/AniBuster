/** Copies text, with a fallback for browsers that block the clipboard API. Resolves to whether it worked. */
export async function copyText(text: string, container: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    container.append(field); // inside the open dialog, or it can't be focused
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
  }
}
