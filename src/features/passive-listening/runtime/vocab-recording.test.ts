import { resolveObjectURL } from "node:buffer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const HEAD_BYTES = 236;
const FRAME_BYTES = 144;
const FRAME_SEC = 0.024;

/** The clips of the voice pack by voice and text. */
const pack = vi.hoisted(() => ({
 clips: new Map<string, Blob>(),
 loads: new Array<{ url: string; signal?: AbortSignal }>(),
 isDown: false,
 loading: 0,
 mostAtOnce: 0,
}));
vi.mock("@/lib/audio/voice-pack", () => ({
 voicePackClipUrl: async (text: string, voice: string) =>
  pack.clips.has(`${voice}:${text}`) ? `${voice}:${text}` : "",
 loadVoicePackClip: async (url: string, signal?: AbortSignal) => {
  pack.loads.push({ url, signal });
  pack.loading += 1;
  pack.mostAtOnce = Math.max(pack.mostAtOnce, pack.loading);
  await Promise.resolve();
  pack.loading -= 1;
  const clip = pack.clips.get(url);
  if (pack.isDown || !clip) throw new Error("Voice pack 503");
  return clip;
 },
}));

/** A clip whose frames all hold `sound`, after the head that every clip has. */
function clip(sound: number, frameCount: number) {
 return new Blob([
  new Uint8Array(HEAD_BYTES),
  new Uint8Array(frameCount * FRAME_BYTES).fill(sound),
 ]);
}

const word = (hanzi: string, pinyin: string, meaning: string) => ({ hanzi, pinyin, meaning });
/** What the lesson also knows about a word. */
const unread = { id: "v", traditional: "", pos: "", hanviet: "" };
const track = (id: string) => ({ id, src: `/api/lessons/${id}` });
const lessons = new Map<string, ReturnType<typeof word>[]>();
const fetchLesson = vi.fn(async (address: string) => {
 const vocab = lessons.get(address);
 return vocab
  ? Response.json({ lesson: { vocab: vocab.map((entry) => ({ ...unread, ...entry })) } })
  : Response.json({ error: "none" }, { status: 404 });
});

const openRecordings = () => import("./vocab-recording");

/** What the frames of a file hold, one after the other, as `[sound, number of frames]`. */
async function soundsIn(src: string) {
 const bytes = new Uint8Array((await resolveObjectURL(src)?.arrayBuffer()) ?? []);
 const sounds: [number | string, number][] = [];
 for (let start = 0; start < bytes.length; start += FRAME_BYTES) {
  const frame = bytes.subarray(start, start + FRAME_BYTES);
  const isSilent =
   frame.subarray(0, 4).join() === "255,243,100,196" &&
   frame.subarray(4).every((byte) => byte === 0);
  const sound = isSilent ? "silence" : frame[0];
  const last = sounds.at(-1);
  if (last?.[0] === sound) last[1] += 1;
  else sounds.push([sound, 1]);
 }
 return sounds;
}

beforeEach(() => {
 vi.resetModules();
 vi.stubGlobal("fetch", fetchLesson);
 fetchLesson.mockClear();
 Object.assign(pack, { isDown: false, loads: [], loading: 0, mostAtOnce: 0 });
 pack.clips = new Map([
  ["zh:开户", clip(1, 10)],
  ["vi:mở tài khoản", clip(2, 6)],
  ["zh:汇款", clip(3, 12)],
  ["vi:chuyển tiền", clip(4, 8)],
 ]);
 lessons.clear();
 lessons.set("/api/lessons/bank", [
  word("开户", "kāihù", "mở tài khoản"),
  word("汇款", "huìkuǎn", "chuyển tiền"),
 ]);
});
afterEach(() => vi.unstubAllGlobals());

describe("the words of a lesson in one file", () => {
 it("reads every word in Chinese, Vietnamese and Chinese again, with pauses", async () => {
  const { vocabRecording } = await openRecordings();
  const { src, words } = await vocabRecording(track("bank"));
  expect(await soundsIn(src)).toEqual([
   [1, 10],
   ["silence", 25],
   [2, 6],
   ["silence", 4],
   [1, 10],
   ["silence", 29],
   [3, 12],
   ["silence", 25],
   [4, 8],
   ["silence", 4],
   [3, 12],
   ["silence", 29],
  ]);
  expect(words).toEqual([
   { ...word("开户", "kāihù", "mở tài khoản"), number: 1, startSec: 0 },
   {
    ...word("汇款", "huìkuǎn", "chuyển tiền"),
    number: 2,
    startSec: expect.closeTo((10 + 25 + 6 + 4 + 10 + 29) * FRAME_SEC),
   },
  ]);
 });

 it("reads a word that has no Vietnamese clip in Chinese, and leaves out one without any", async () => {
  pack.clips.delete("vi:mở tài khoản");
  lessons.set("/api/lessons/bank", [
   word("柜台", "guìtái", "quầy"),
   word("开户", "kāihù", "mở tài khoản"),
  ]);
  const { vocabRecording } = await openRecordings();
  const { src, words } = await vocabRecording(track("bank"));
  expect(await soundsIn(src)).toEqual([
   [1, 10],
   ["silence", 25],
   [1, 10],
   ["silence", 29],
  ]);
  expect(words).toMatchObject([{ hanzi: "开户", number: 1, startSec: 0 }]);
 });

 it.each([
  ["the lesson is not there", () => lessons.clear()],
  ["the voice pack has none of the words", () => pack.clips.clear()],
  ["a clip does not load", () => Object.assign(pack, { isDown: true })],
  [
   "a clip is encoded in another way",
   () => pack.clips.set("zh:汇款", new Blob(["RIFF".repeat(99)])),
  ],
 ])("fails when %s, and is made anew the next time", async (_case, breakIt) => {
  const { clips } = pack;
  const words = lessons.get("/api/lessons/bank") ?? [];
  const goodClips = new Map(clips);
  const { vocabRecording } = await openRecordings();
  breakIt();
  await expect(vocabRecording(track("bank"))).rejects.toThrow();

  lessons.set("/api/lessons/bank", words);
  Object.assign(pack, { clips: goodClips, isDown: false });
  await expect(vocabRecording(track("bank"))).resolves.toMatchObject({ words: [{}, {}] });
 });
});

describe("a long list of words", () => {
 const words = Array.from({ length: 90 }, (_, index) => word(`词${index}`, "cí", `từ ${index}`));
 beforeEach(() => {
  lessons.set("/api/lessons/long", words);
  for (const [index, { hanzi, meaning }] of words.entries()) {
   pack.clips.set(`zh:${hanzi}`, clip(1 + index, 2));
   pack.clips.set(`vi:${meaning}`, clip(101 + index, 2));
  }
 });

 it("is loaded a part at a time and still read in its order", async () => {
  const { vocabRecording } = await openRecordings();
  const { src, words: spoken } = await vocabRecording(track("long"));
  expect(pack.loads).toHaveLength(180);
  expect(pack.mostAtOnce).toBe(48);
  expect(spoken.map(({ hanzi }) => hanzi)).toEqual(words.map(({ hanzi }) => hanzi));
  const sounds = (await soundsIn(src))
   .map(([sound]) => sound)
   .filter((sound) => sound !== "silence");
  expect(sounds).toEqual(words.flatMap((_, index) => [1 + index, 101 + index, 1 + index]));
 });

 it("stops loading after a clip that failed", async () => {
  const { vocabRecording } = await openRecordings();
  pack.isDown = true;
  await expect(vocabRecording(track("long"))).rejects.toThrow("503");
  expect(pack.loads.every(({ signal }) => signal?.aborted)).toBe(true);
  expect(pack.loads.length).toBeLessThanOrEqual(48);
 });
});

describe("the recordings in memory", () => {
 it("are made once, and freed when they are dropped", async () => {
  lessons.set("/api/lessons/shop", [word("汇款", "huìkuǎn", "chuyển tiền")]);
  const { vocabRecording, dropVocabRecordings } = await openRecordings();
  const bank = await vocabRecording(track("bank"));
  const shop = await vocabRecording(track("shop"));
  expect(await vocabRecording(track("bank"))).toBe(bank);
  expect(fetchLesson).toHaveBeenCalledTimes(2);

  dropVocabRecordings("shop");
  await Promise.resolve();
  expect(resolveObjectURL(bank.src)).toBeUndefined();
  expect(resolveObjectURL(shop.src)).toBeDefined();
  expect(await vocabRecording(track("shop"))).toBe(shop);
  expect(await vocabRecording(track("bank"))).not.toBe(bank);

  dropVocabRecordings();
  await Promise.resolve();
  expect(resolveObjectURL(shop.src)).toBeUndefined();
 });

 it("stop loading when they are dropped before they are ready", async () => {
  const { vocabRecording, dropVocabRecordings } = await openRecordings();
  const recording = vocabRecording(track("bank"));
  await vi.waitFor(() => expect(pack.loads.length).toBeGreaterThan(0));
  dropVocabRecordings();
  expect(pack.loads.every(({ signal }) => signal?.aborted)).toBe(true);
  // Made for nobody, the file does not stay behind either.
  const { src } = await recording;
  await Promise.resolve();
  expect(resolveObjectURL(src)).toBeUndefined();
 });
});

it("has a silent clip, long enough for the media keys and always the same one", async () => {
 const { silentClipSrc } = await openRecordings();
 const src = silentClipSrc();
 expect(await soundsIn(src)).toEqual([["silence", Math.round(10 / FRAME_SEC)]]);
 expect(silentClipSrc()).toBe(src);
});
