import { ImageResponse } from "next/og";
import { createElement } from "react";
import Icon from "./icon";

export const alt = "Chinese Learning Workspace";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateImageMetadata() {
 return [{ id: "1200x630.png", alt, size, contentType }];
}

export default async function OpenGraphImage() {
 const icon = await Icon({ id: Promise.resolve("512.png") });
 const png = Buffer.from(await icon.arrayBuffer()).toString("base64");

 return new ImageResponse(
  <div
   style={{
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 28,
    width: "100%",
    height: "100%",
    background: "#fff2df",
    color: "#352819",
    fontFamily: "sans-serif",
   }}
  >
   {createElement("img", {
    src: `data:image/png;base64,${png}`,
    width: 264,
    height: 264,
    alt: "",
    style: { borderRadius: 44 },
   })}
   <div style={{ display: "flex", fontSize: 30, color: "#352819" }}>
    A focused workspace for learning Chinese.
   </div>
  </div>,
  size,
 );
}
