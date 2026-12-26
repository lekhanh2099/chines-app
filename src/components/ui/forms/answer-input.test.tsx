import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AnswerInput } from "./answer-input";

const pointer = vi.hoisted(() => ({ coarse: false }));

vi.mock("@/hooks/useCoarsePointer", () => ({ useCoarsePointer: () => pointer.coarse }));

describe("AnswerInput", () => {
 beforeEach(() => {
  pointer.coarse = false;
 });

 it("is a search field on a touch device, so Android shows no autofill bar", () => {
  pointer.coarse = true;
  const markup = renderToStaticMarkup(<AnswerInput aria-label="Đáp án" className="flex-1" />);
  expect(markup).toContain('type="search"');
  expect(markup).toContain("::-webkit-search-cancel-button]:hidden");
  expect(markup).toContain("flex-1");
 });

 it("stays a text field on a computer, where Escape empties a search field", () => {
  expect(renderToStaticMarkup(<AnswerInput aria-label="Đáp án" />)).toContain('type="text"');
 });
});
