import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createElement } from "react";
import { ImageResponse } from "next/og";

export function generateImageMetadata() {
 return [
  { id: "32.png", size: { width: 32, height: 32 }, contentType: "image/png" },
  { id: "192.png", size: { width: 192, height: 192 }, contentType: "image/png" },
  { id: "512.png", size: { width: 512, height: 512 }, contentType: "image/png" },
  { id: "maskable.png", size: { width: 512, height: 512 }, contentType: "image/png" },
 ];
}

export default async function Icon({
 id,
}: {
 id: Promise<ReturnType<typeof generateImageMetadata>[number]["id"]>;
}) {
 const imageId = await id;
 const dimension =
  imageId === "32.png" ? 32 : imageId === "180.png" ? 180 : imageId === "192.png" ? 192 : 512;
 const monochrome = dimension === 32;
 let svg = await readFile(
  join(process.cwd(), "public", monochrome ? "favicon.svg" : "zhuo-app.svg"),
  "utf8",
 );
 svg = svg.replace(/<style>[\s\S]*?<\/style>/, "");

 if (monochrome) {
  svg = svg.replace('viewBox="0 0 320 320"', 'width="320" height="320" viewBox="0 0 320 320"');
 } else if (imageId === "maskable.png") {
  svg = svg
   .replace('viewBox="0 0 900 900"', 'viewBox="-112 -112 1124 1124"')
   .replace(
    "</defs>",
    '</defs><rect x="-112" y="-112" width="1124" height="1124" fill="#f9ca92"/>',
   );
 }

 return new ImageResponse(
  createElement("img", {
   src: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
   width: dimension,
   height: dimension,
   alt: "",
  }),
  { width: dimension, height: dimension },
 );
}
