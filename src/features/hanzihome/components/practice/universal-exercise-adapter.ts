import { splitTrailingTranslation } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import {
 type ContextualVocabDrillItem,
 generateContextualVocabDrills,
 pairPracticeBlankAnswers,
 parsePracticeExerciseItem,
} from "@/features/hanzihome/components/business-chinese/business-chinese-study-utils";
import type { UniversalExerciseItem, UniversalInteraction } from "./universal-exercise.types";

const PUNCTUATION_CLEANUP = /[，。！？；：、“”‘’（）().,!?;:'"\s…—_＿-]/gu;

export function adaptVocabDrillsToUniversal(
 drills: readonly ContextualVocabDrillItem[],
): UniversalExerciseItem[] {
 return drills.map((drill) => {
  const blankMatch = drill.displayPrompt.match(/^([\s\S]*?)(?:[_＿]{3,}|…{2,}|\.\.\.+)([\s\S]*)$/u);
  const preText = blankMatch ? blankMatch[1]?.trim() : undefined;
  const postText = blankMatch ? blankMatch[2]?.trim() : undefined;

  return {
   id: drill.id,
   category: "vocab_cloze",
   title: "Điền từ vào chỗ trống",
   prompt: drill.displayPrompt,
   promptTranslation: drill.sentenceTranslation,
   hint: `${drill.targetPinyin} · ${drill.targetMeaning}`,
   audioText: drill.fullSentence,
   interaction: {
    type: "cloze",
    expectedAnswer: drill.targetWord,
    placeholder: "Nhập từ phù hợp",
    preText,
    postText,
   },
  };
 });
}

export function adaptTextbookPracticeToUniversal(
 blocks: readonly TextbookLesson["sections"][number]["blocks"][number][],
): UniversalExerciseItem[] {
 const { pairedAnswers, consumedAnswerBlockIds } = pairPracticeBlankAnswers(blocks);
 const items: UniversalExerciseItem[] = [];
 let currentSubheading = "";

 blocks.forEach((block) => {
  if (block.type === "subheading") {
   currentSubheading = block.text.trim();
   return;
  }
  if (block.type !== "paragraph") return;
  if (consumedAnswerBlockIds.has(block.id)) return;

  const rawText = block.text.trim();
  if (!rawText) return;

  let promptText = "";
  let answerText = "";

  // Case A: Block has arrow "prompt → answer"
  const arrowMatch = rawText.match(/^([\s\S]+?)\s*→\s*([\s\S]+)$/u);
  if (arrowMatch) {
   promptText = arrowMatch[1]?.trim() ?? "";
   answerText = arrowMatch[2]?.trim() ?? "";
  } else if (pairedAnswers.has(block.id)) {
   // Case B: Block paired with answer from answers block below
   promptText = rawText;
   answerText = pairedAnswers.get(block.id) ?? "";
  } else {
   // Case C: Question without arrow or separate block (e.g. conversational/substitution/numbered drill)
   const isExerciseItem =
    /^[(（]?\d+[\.、)）]/u.test(rawText) ||
    /^[①②③④⑤⑥⑦⑧⑨⑩]/u.test(rawText) ||
    /[_＿]{3,}/u.test(rawText) ||
    /[?？]/u.test(rawText);

   if (!isExerciseItem) return;
   promptText = rawText;
   answerText = "";
  }

  // Skip answer-only blocks
  if (/^(?:Đáp án|👉\s*Đáp án|正确答案|参考答案)\s*[:：]?\s*$/iu.test(promptText)) {
   return;
  }

  const answerLines = answerText.split("\n").map((line) => splitTrailingTranslation(line));
  const explanation = answerLines
   .map((line) => line.translation)
   .filter(Boolean)
   .join("\n");
  const parsed = parsePracticeExerciseItem(
   promptText,
   answerLines.map((line) => line.source).join("\n"),
  );

  if (parsed.choices.length > 0 && parsed.correctChoice) {
   const options = parsed.choices.map((choice) => ({ key: choice.key, label: choice.text }));
   const correctKey = parsed.correctChoice;
   const finalPrompt = parsed.displayPrompt;

   items.push({
    id: block.id,
    category: "practice_choice",
    title: currentSubheading || parsed.keywordHint || "Chọn đáp án đúng",
    prompt: finalPrompt,
    promptTranslation: block.translation?.trim() || undefined,
    explanation: explanation || undefined,
    hint: parsed.keywordHint || undefined,
    audioText: finalPrompt,
    interaction: {
     type: "choice",
     options,
     correctKey,
    },
   });
   return;
  }

  // Reorder interaction
  if (parsed.reorderTokens.length > 0) {
   items.push({
    id: block.id,
    category: "practice_reorder",
    title: currentSubheading || "Sắp xếp câu",
    prompt: parsed.displayPrompt,
    explanation: explanation || undefined,
    audioText: parsed.answer || parsed.displayPrompt,
    interaction: {
     type: "reorder",
     tokens: [...parsed.reorderTokens],
     correctOrder: parsed.answer
      ? parsed.answer.split(/\s+/u).filter(Boolean)
      : [...parsed.reorderTokens],
    },
   });
   return;
  }

  // Cloze interaction
  if (parsed.hasBlank || /[_＿]{3,}/u.test(parsed.displayPrompt)) {
   // A blank without a source answer cannot be auto-graded safely. It remains
   // available in the source practice renderer, but is excluded from this
   // universal auto-graded runner until an answer key exists.
   if (!parsed.answer.trim()) return;

   const blankMatch = parsed.displayPrompt.match(
    /^([\s\S]*?)(?:[_＿]{3,}|…{2,}|\.\.\.+)([\s\S]*)$/u,
   );
   const preText = blankMatch ? blankMatch[1]?.trim() : undefined;
   const postText = blankMatch ? blankMatch[2]?.trim() : undefined;

   items.push({
    id: block.id,
    category: "practice_cloze",
    title: currentSubheading || parsed.keywordHint || "Điền từ vào chỗ trống",
    prompt: parsed.displayPrompt,
    explanation: explanation || undefined,
    hint: parsed.keywordHint || undefined,
    audioText: parsed.answer || parsed.displayPrompt,
    interaction: {
     type: "cloze",
     expectedAnswer: parsed.answer || "",
     placeholder: "Nhập từ phù hợp",
     preText,
     postText,
    },
   });
   return;
  }

  // Open interaction (short answer, oral drill, translation)
  items.push({
   id: block.id,
   category: "practice_open",
   title: currentSubheading || "Câu hỏi luyện tập",
   prompt: parsed.displayPrompt,
   promptTranslation: block.translation?.trim() || undefined,
   explanation: explanation || undefined,
   audioText: parsed.displayPrompt,
   interaction: {
    type: "open",
    suggestedAnswer: parsed.answer,
   },
  });
 });

 return items;
}

export function adaptAllLessonExercises(lesson: TextbookLesson): UniversalExerciseItem[] {
 const vocabDrills = generateContextualVocabDrills(lesson);
 const universalVocabItems = adaptVocabDrillsToUniversal(vocabDrills);

 const practiceBlocks: TextbookLesson["sections"][number]["blocks"][number][] = [];
 lesson.sections.forEach((section: TextbookLesson["sections"][number]) => {
  if (section.category === "practice") {
   practiceBlocks.push(...section.blocks);
  }
 });

 const universalTextbookItems = adaptTextbookPracticeToUniversal(practiceBlocks);

 return [...universalVocabItems, ...universalTextbookItems];
}

type EvaluatorStrategy = (interaction: UniversalInteraction, answer: string) => boolean;

const EVALUATOR_REGISTRY: Record<UniversalInteraction["type"], EvaluatorStrategy> = {
 cloze: (interaction, answer) => {
  if (interaction.type !== "cloze") return false;
  const cleanInput = answer.trim().replace(PUNCTUATION_CLEANUP, "");
  const cleanTarget = interaction.expectedAnswer.trim().replace(PUNCTUATION_CLEANUP, "");
  if (!cleanTarget) return false;
  if (cleanInput.length > 0 && cleanInput === cleanTarget) return true;

  // Check reconstructed sentence if preText/postText are present
  const reconstructed =
   `${interaction.preText ?? ""}${cleanInput}${interaction.postText ?? ""}`.replace(
    PUNCTUATION_CLEANUP,
    "",
   );
  if (reconstructed === cleanTarget) return true;

  // Check split candidates (e.g. answer alternatives)
  const candidates = interaction.expectedAnswer
   .split(/[/、\n]/u)
   .map((c) => c.trim().replace(PUNCTUATION_CLEANUP, ""))
   .filter(Boolean);
  return candidates.includes(cleanInput);
 },
 choice: (interaction, answer) => {
  if (interaction.type !== "choice") return false;
  return answer.trim().toUpperCase() === interaction.correctKey.trim().toUpperCase();
 },
 reorder: (interaction, answer) => {
  if (interaction.type !== "reorder") return false;
  const cleanInput = answer.trim().replace(PUNCTUATION_CLEANUP, "");
  const cleanTarget = interaction.correctOrder.join("").trim().replace(PUNCTUATION_CLEANUP, "");
  return cleanInput.length > 0 && cleanInput === cleanTarget;
 },
 open: (_interaction, answer) => {
  return answer.trim().length > 0;
 },
};

export function evaluateUniversalAnswer(item: UniversalExerciseItem, userAnswer: string): boolean {
 const evaluate = EVALUATOR_REGISTRY[item.interaction.type];
 return evaluate(item.interaction, userAnswer);
}
