import { expect, it } from "vitest";
import { wrapText } from "./receiptImage";

it("wraps between words, and leaves one long word whole", () => {
  const widthOf = (text: string) => text.length;
  expect(wrapText("Your Lie in April", 11, widthOf)).toEqual(["Your Lie in", "April"]);
  expect(wrapText("Supercalifragilistic days", 10, widthOf)).toEqual(["Supercalifragilistic", "days"]);
});
