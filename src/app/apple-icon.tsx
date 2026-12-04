import Icon from "./icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export function generateImageMetadata() {
 return [{ id: "180.png", size, contentType }];
}

export default function AppleIcon() {
 return Icon({ id: Promise.resolve("180.png") });
}
