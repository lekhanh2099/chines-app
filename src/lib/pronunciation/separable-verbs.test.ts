import { describe, expect, it } from "vitest";

import { findSeparableVerbs } from "./separable-verbs";

function parts(text: string): string[] {
 return findSeparableVerbs(text).map((match) =>
  match.verbEnd === match.objectStart
   ? text.slice(match.verbStart, match.objectEnd)
   : `${text.slice(match.verbStart, match.verbEnd)}…${text.slice(match.objectStart, match.objectEnd)}`,
 );
}

describe("findSeparableVerbs", () => {
 it.each([
  ["两人见了面就站在门口聊天。", ["见…面", "聊天"]],
  ["连续三天没睡好觉了，他想洗个澡。", ["睡…觉", "洗…澡"]],
  ["你帮了我的大忙。", ["帮…忙"]],
  ["别生他的气。", ["生…气"]],
  ["我们一起吃过几次饭。", ["吃…饭"]],
  ["我不担心。", ["担心"]],
  ["我一下课就去看她。", ["下课"]],
  ["我想出去散散步。", ["散步"]],
  ["特别是上下班的时候。", ["下班"]],
  // 看见 is a verb-complement word; 见…面 does not reach into 面包.
  ["看见了面包", ["看见"]],
 ])("marks joined and split separable verbs in %s", (text, expected) => {
  expect(parts(text)).toEqual(expected);
 });

 it.each([
  ["他说的话全是真的。"],
  ["我们说过的话"],
  ["那天我做的饭很好吃。"],
  ["我们是留学生。"],
  ["请复述一下课文。"],
  ["他马上课都不上了。"],
  ["生活气息很浓。"],
 ])("leaves relative clauses, noun compounds and other words unmarked: %s", (text) => {
  expect(parts(text)).toEqual([]);
 });
 it.each([
  ["两人见了面就聊天。", ["verb-object", "verb-object"]],
  ["我看不见黑板，也听不懂。", ["verb-complement", "verb-complement"]],
  ["他离不开家。", ["verb-complement"]],
  ["我头有点儿疼，心太软。", ["subject-predicate", "subject-predicate"]],
 ])("tells the structure of each separable word in %s", (text, expected) => {
  expect(findSeparableVerbs(text).map((match) => match.structure.id)).toEqual(expected);
 });

 it.each([["胆子很小。"], ["他心里很好。"]])("leaves other splits unmarked: %s", (text) => {
  expect(parts(text)).toEqual([]);
 });
});
