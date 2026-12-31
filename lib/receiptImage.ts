import { BRAND_NAME } from "@/lib/brand";
import { barcodePath } from "@/lib/design/barcode";
import { BORDER, BORDER_WIDTH, LETTERS, LOGO_BOX, TICKET } from "@/lib/design/printedLogo";
import type { ReceiptLine } from "@/lib/store/receipt";

/**
 * Draws the receipt as a picture to share. It's drawn by hand because browsers can't turn part of a page into an image.
 * There are no covers on it, so nobody's artwork gets copied.
 */

const WIDTH = 1080;
/** The 4:5 shape most apps show without cropping. Long titles make it taller. */
const MIN_HEIGHT = 1350;
const MARGIN = 80;
const PAPER = { x: 120, width: 840, padding: 60, color: "#fbfaf5" };
const TEAR = { width: 42, height: 22 };
const INK = "#11182b";
const LEFT = PAPER.x + PAPER.padding;
const RIGHT = PAPER.x + PAPER.width - PAPER.padding;
const CENTER = WIDTH / 2;
const LOGO_WIDTH = 520;
const BARCODE = { width: 94, height: 44, scale: 3.2 };

export interface ReceiptDetails {
  lines: readonly ReceiptLine[];
  date: string;
  titleCount: number;
  /** Printed at the bottom, so the image still leads back here when an app drops the link. */
  site: string;
}

/** Draws from the top and returns where it ended. Measuring does the same without drawing. */
type Draw = (context: CanvasRenderingContext2D, top: number, isMeasuring: boolean) => number;

function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image);
}

/**
 * Only our own font. The stand-in that Next adds after it needs Arial, and asking for it fails where that isn't
 * installed, such as on Android and Linux. If ours can't load either, the receipt is drawn in whatever there is.
 */
async function loadFont(name: string) {
  await Promise.allSettled([document.fonts.load(`500 34px ${name}`), document.fonts.load(`700 46px ${name}`)]);
}

export function wrapText(text: string, maxWidth: number, widthOf: (text: string) => number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && widthOf(`${last} ${word}`) <= maxWidth) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

function drawLogo(context: CanvasRenderingContext2D, top: number) {
  const scale = LOGO_WIDTH / LOGO_BOX.width;
  context.save();
  context.translate(CENTER - LOGO_WIDTH / 2, top);
  context.scale(scale, scale);
  context.translate(-LOGO_BOX.x, -LOGO_BOX.y);
  context.fill(new Path2D(TICKET), "evenodd");
  context.strokeStyle = context.fillStyle = PAPER.color;
  context.lineWidth = BORDER_WIDTH;
  context.lineJoin = "round";
  context.stroke(new Path2D(BORDER));
  context.fill(new Path2D(LETTERS), "evenodd");
  context.restore();
}

function drawRule(context: CanvasRenderingContext2D, y: number, color: string) {
  context.save();
  context.strokeStyle = color;
  context.lineWidth = 4;
  context.setLineDash([14, 10]);
  context.beginPath();
  context.moveTo(LEFT, y);
  context.lineTo(RIGHT, y);
  context.stroke();
  context.restore();
}

function receiptPrint({ lines, date, titleCount, site }: ReceiptDetails, family: string): Draw {
  return (context, top, isMeasuring) => {
    const write = (text: string, x: number, y: number, font: string, align: CanvasTextAlign = "left") => {
      context.font = `${font} ${family}`;
      context.textAlign = align;
      if (!isMeasuring) context.fillText(text, x, y);
    };
    let y = top + PAPER.padding;
    if (!isMeasuring) drawLogo(context, y);
    y += LOGO_WIDTH * (LOGO_BOX.height / LOGO_BOX.width) + 62;
    write(date, CENTER, y, "500 34px", "center");
    y += 34;
    if (!isMeasuring) drawRule(context, y, INK);

    for (const { role, title, length, isWatching } of lines) {
      y += 60;
      write(role, LEFT, y, "500 34px");
      write(length, RIGHT, y, "500 34px", "right");
      context.font = `700 46px ${family}`;
      const rows = wrapText(title, RIGHT - LEFT, (text) => context.measureText(text).width);
      for (const row of rows) {
        y += 56;
        write(row, LEFT, y, "700 46px");
      }
      if (isWatching) {
        y += 56;
        context.font = `700 30px ${family}`;
        const width = context.measureText("Watching this one").width;
        if (!isMeasuring) {
          context.save();
          context.fillStyle = "#ffc400";
          context.fillRect(LEFT, y - 33, width + 24, 46);
          context.restore();
        }
        write("Watching this one", LEFT + 12, y, "700 30px");
      }
      y += 32;
      if (!isMeasuring) drawRule(context, y, "#aaaabb");
    }

    y += 62;
    write(`Picked from ${titleCount} titles on my wall`, CENTER, y, "500 34px", "center");
    y += 40;
    if (!isMeasuring) {
      context.save();
      context.translate(CENTER - (BARCODE.width * BARCODE.scale) / 2, y);
      context.scale(BARCODE.scale, BARCODE.scale * 0.6);
      context.fill(new Path2D(barcodePath(lines.map(({ titleId }) => titleId).join())));
      context.restore();
    }
    y += BARCODE.height * BARCODE.scale * 0.6 + 50;
    write(site, CENTER, y, "700 36px", "center");
    return y + PAPER.padding;
  };
}

function paperShape(top: number, bottom: number): Path2D {
  const shape = new Path2D();
  shape.moveTo(PAPER.x, top);
  shape.lineTo(PAPER.x + PAPER.width, top);
  shape.lineTo(PAPER.x + PAPER.width, bottom);
  for (let step = 1; step <= PAPER.width / TEAR.width; step++) {
    const right = PAPER.x + PAPER.width - (step - 1) * TEAR.width;
    shape.lineTo(right - TEAR.width / 2, bottom + TEAR.height);
    shape.lineTo(right - TEAR.width, bottom);
  }
  shape.closePath();
  return shape;
}

function drawBackground(context: CanvasRenderingContext2D, photo: HTMLImageElement, height: number) {
  const scale = Math.max(WIDTH / photo.width, height / photo.height);
  const [width, tall] = [photo.width * scale, photo.height * scale];
  context.drawImage(photo, (WIDTH - width) / 2, height - tall, width, tall);
  const shade = context.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgba(11, 29, 89, 0.45)");
  shade.addColorStop(1, "rgba(5, 11, 42, 0.75)");
  context.fillStyle = shade;
  context.fillRect(0, 0, WIDTH, height);
}

function drawPaper(context: CanvasRenderingContext2D, texture: HTMLImageElement, top: number, bottom: number) {
  const shape = paperShape(top, bottom);
  context.save();
  context.shadowColor = "rgba(2, 5, 22, 0.7)";
  context.shadowBlur = 50;
  context.shadowOffsetY = 24;
  context.fillStyle = PAPER.color;
  context.fill(shape);
  context.restore();

  context.save();
  context.clip(shape);
  const grain = context.createPattern(texture, "repeat");
  if (grain) {
    context.globalCompositeOperation = "soft-light";
    context.fillStyle = grain;
    context.fillRect(PAPER.x, top, PAPER.width, bottom - top + TEAR.height);
    context.globalCompositeOperation = "source-over";
  }
  // The curl of paper that came off a roll.
  const curl = context.createLinearGradient(PAPER.x, 0, PAPER.x + PAPER.width, 0);
  for (const [stop, alpha] of [[0, 0.16], [0.07, 0], [0.45, 0], [0.5, 0.07], [0.55, 0], [0.93, 0], [1, 0.16]]) {
    curl.addColorStop(stop, `rgba(60, 60, 80, ${alpha})`);
  }
  context.fillStyle = curl;
  context.fillRect(PAPER.x, top, PAPER.width, bottom - top + TEAR.height);
  context.restore();
}

/** Throws when the browser can't draw or save it. */
export async function drawReceipt(details: ReceiptDetails): Promise<File> {
  const family = getComputedStyle(document.body).fontFamily;
  const [photo, texture] = await Promise.all([
    loadImage("/store/store-phone.webp"), loadImage("/textures/paper.webp"), loadFont(family.split(",")[0]),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw images.");

  const print = receiptPrint(details, family);
  const paperHeight = print(context, 0, true);
  // Changing the height clears the canvas, so it has to come before any drawing.
  canvas.height = Math.max(MIN_HEIGHT, paperHeight + TEAR.height + MARGIN * 2);
  const top = (canvas.height - paperHeight - TEAR.height) / 2;
  drawBackground(context, photo, canvas.height);
  drawPaper(context, texture, top, top + paperHeight);
  context.fillStyle = INK;
  print(context, top, false);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The browser couldn't save the image.");
  return new File([blob], `${BRAND_NAME.toLowerCase()}-receipt.png`, { type: "image/png" });
}
