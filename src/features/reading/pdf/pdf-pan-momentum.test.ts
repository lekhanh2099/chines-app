import { describe, expect, it } from "vitest";

import { panReleaseVelocity } from "./pdf-pan-momentum";

const moving = [
 { x: 100, y: 500, time: 1000 },
 { x: 100, y: 480, time: 1016 },
 { x: 100, y: 460, time: 1032 },
];

describe("PDF pan momentum", () => {
 it("glides at the finger's speed when it lifts while moving", () => {
  expect(panReleaseVelocity(moving, 1036)).toEqual({ x: 0, y: -1.25 });
 });

 it("stays put when the finger rested before lifting, or never moved", () => {
  expect(panReleaseVelocity(moving, 1400)).toEqual({ x: 0, y: 0 });
  expect(panReleaseVelocity(moving.slice(0, 1), 1000)).toEqual({ x: 0, y: 0 });
  expect(panReleaseVelocity([], 1000)).toEqual({ x: 0, y: 0 });
 });
});
