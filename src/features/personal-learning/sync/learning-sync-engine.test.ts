import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PracticeLedger } from "@/features/youtube-shadowing/model/practice-ledger";
import type { ShadowingProgress } from "@/features/youtube-shadowing/model/youtube-transcript.schemas";

import type { LearningSyncTransport } from "./learning-sync-engine";
import type { LearningSyncDocument } from "./learning-sync.schemas";

const vocabNodeId = "sync:vocab-weakness";
const practiceNodeId = "sync:shadowing-practice";
const videoNodeId = "sync:shadowing-video:aaaaaaaaaaa";
const playlistsNodeId = "sync:listening-playlists";

const video: ShadowingProgress = {
 videoId: "aaaaaaaaaaa",
 title: "智能时代",
 positionMs: 0,
 sentenceIndex: 0,
 mode: "echo",
 savedAt: "2026-12-07T03:00:00.000Z",
 source: "youtube",
 isTimed: true,
 segments: ["你好", "再见"].map((text, index) => ({
  startMs: index * 1000,
  endMs: index * 1000 + 900,
  text,
  wordTimings: [{ startMs: index * 1000, endMs: index * 1000 + 900, startIndex: 0, endIndex: 2 }],
 })),
 translations: [],
};

const commute = { id: "p1", name: "Đi làm", trackIds: ["nhip-cau/l01-text"] };
const evening = { id: "p2", name: "Buổi tối", trackIds: ["nhip-cau/l02-text"] };

/** The rows of one learner, latest change first, with the revision rule of the route. */
function createServer() {
 const rows = new Map<string, LearningSyncDocument>();
 const server = {
  rows,
  requests: [""],
  isOnline: true,
  /** Runs once, right before the next write arrives. */
  beforeWrite: () => {},
  put(nodeId: string, document: LearningSyncDocument) {
   rows.delete(nodeId);
   rows.set(nodeId, structuredClone(document));
  },
  takeRequests: () => server.requests.splice(0),
 };
 const receive = async (request: string) => {
  server.requests.push(request);
  await Promise.resolve();
  if (!server.isOnline) throw new TypeError("Failed to fetch");
 };
 const transport: LearningSyncTransport = {
  async list() {
   await receive("list");
   return [...rows].map(([nodeId, { revision }]) => ({ nodeId, revision })).toReversed();
  },
  async read(nodeId) {
   await receive(`read ${nodeId}`);
   const row = rows.get(nodeId);
   if (!row) throw new Error("404");
   return structuredClone(row);
  },
  async write({ nodeId, expectedRevision, state }) {
   await receive(`write ${nodeId}`);
   const intrude = server.beforeWrite;
   server.beforeWrite = () => {};
   intrude();
   if ((rows.get(nodeId)?.revision ?? 0) !== expectedRevision) return 0;
   server.put(nodeId, { revision: expectedRevision + 1, state });
   return expectedRevision + 1;
  },
 };
 server.takeRequests();
 return Object.assign(server, { transport });
}

function createStorage() {
 const stored = new Map<string, string>();
 return {
  isFull: false,
  getItem: (key: string) => stored.get(key) ?? null,
  setItem(key: string, value: string) {
   if (this.isFull) throw new Error("QuotaExceededError");
   stored.set(key, value);
  },
  removeItem: (key: string) => void stored.delete(key),
 };
}

/** A browser of the learner with the real stores, documents and merge rules. */
async function openDevice(
 server: ReturnType<typeof createServer>,
 { userId = "user-1", storage = createStorage() } = {},
) {
 const browserWindow = { localStorage: storage };
 vi.stubGlobal("window", browserWindow);
 vi.resetModules();
 const { createLearningSyncEngine } = await import("./learning-sync-engine");
 const { openLearningSyncAgreements } = await import("./learning-sync-agreements");
 const sources = await import("./learning-sync-sources");
 const vocab = await import("@/features/hanzihome/components/review/vocab-weakness-store");
 const { listeningLibraryStore } =
  await import("@/features/passive-listening/runtime/listening-library-store");
 const ledgers = await import("@/features/youtube-shadowing/local/practice-ledger-storage");
 const histories = await import("@/features/youtube-shadowing/local/shadowing-history-storage");
 const { applyPracticeRating } = await import("@/features/youtube-shadowing/model/practice-ledger");
 const { newestProgressFirst } =
  await import("@/features/youtube-shadowing/model/shadowing-progress-merge");
 const queryClient = new QueryClient();
 const lifetime = new AbortController();
 const engine = createLearningSyncEngine({
  sources: [
   sources.vocabWeaknessSyncSource(userId),
   sources.practiceLedgerSyncSource(userId, queryClient),
   sources.shadowingVideoSyncSource(userId, queryClient),
   sources.listeningPlaylistsSyncSource(userId),
  ],
  transport: server.transport,
  agreements: openLearningSyncAgreements(userId),
  signal: lifetime.signal,
 });
 const ledgerKey = ledgers.practiceLedgerStorageKey(userId);
 const historyKey = histories.shadowingHistoryStorageKey(userId);
 /** Everything in the tests runs in turn, so one device at a time owns the global window. */
 const activate = () => vi.stubGlobal("window", browserWindow);

 return {
  storage,
  signOut: () => lifetime.abort(),
  answer(hanzi: string, score: number) {
   activate();
   vocab.recordVocabAttempt({
    hanzi,
    score,
    responseMs: 0,
    usedHint: false,
    missedChars: score < 100 ? hanzi : "",
    confusedWithOtherWord: false,
   });
  },
  rate(sentenceIndex: number, rating: "again" | "ok" | "good", videoId = video.videoId) {
   activate();
   const ratedAt = new Date().toISOString();
   const ledger = applyPracticeRating(ledgers.readPracticeLedger(ledgerKey), {
    videoId,
    sentenceCount: 40,
    sentenceIndex,
    rating,
    dateKey: ratedAt.slice(0, 10),
    ratedAt,
   });
   ledgers.writePracticeLedger(ledgerKey, ledger);
  },
  save(overrides: Partial<ShadowingProgress> = {}) {
   activate();
   const entry = { ...video, savedAt: new Date().toISOString(), ...overrides };
   const others = histories
    .readShadowingHistory(historyKey)
    .filter((item) => item.videoId !== entry.videoId);
   histories.writeShadowingHistory(historyKey, [entry, ...others].toSorted(newestProgressFirst));
  },
  savePlaylist(playlist: typeof commute) {
   activate();
   listeningLibraryStore.actions.savePlaylist(playlist);
  },
  deletePlaylist(playlistId: string) {
   activate();
   listeningLibraryStore.actions.deletePlaylist(playlistId);
  },
  /** Coming back to the page after more than the shortest time between two pulls. */
  sync() {
   activate();
   vi.setSystemTime(Date.now() + 61_000);
   return engine.catchUp();
  },
  catchUp() {
   activate();
   return engine.catchUp();
  },
  push() {
   activate();
   return engine.push();
  },
  words() {
   activate();
   return vocab.readVocabWeaknessSnapshot();
  },
  ledger() {
   activate();
   return ledgers.readPracticeLedger(ledgerKey);
  },
  history() {
   activate();
   return histories.readShadowingHistory(historyKey);
  },
  /** What the open screens show. */
  shownPlaylists: () =>
   listeningLibraryStore.state.playlists.map(({ id, name, trackIds }) => ({ id, name, trackIds })),
  shownLedger: () =>
   queryClient.getQueryData<PracticeLedger>(ledgers.practiceLedgerQueryKey(ledgerKey)),
  shownHistory: () =>
   queryClient.getQueryData<ShadowingProgress[]>(histories.shadowingHistoryQueryKey(historyKey)),
 };
}

beforeEach(() => {
 vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-07T03:00:00.000Z") });
});

afterEach(() => {
 vi.useRealTimers();
 vi.unstubAllGlobals();
});

describe("learning sync between devices", () => {
 it("copies the first device's records to a new one and then stays quiet", async () => {
  const server = createServer();
  const phone = await openDevice(server);
  phone.answer("存款", 0);
  phone.rate(3, "good");
  phone.save({ sentenceIndex: 4 });
  phone.savePlaylist(commute);
  await phone.sync();
  expect(server.takeRequests()).toEqual([
   "list",
   `write ${vocabNodeId}`,
   `write ${practiceNodeId}`,
   `write ${videoNodeId}`,
   `write ${playlistsNodeId}`,
  ]);
  expect(JSON.stringify(server.rows.get(videoNodeId)?.state)).not.toContain("wordTimings");

  const laptop = await openDevice(server);
  await laptop.sync();
  expect(laptop.words()).toEqual(phone.words());
  expect(laptop.shownLedger()).toEqual(phone.ledger());
  expect(laptop.shownHistory()).toMatchObject([{ videoId: video.videoId, sentenceIndex: 4 }]);
  expect(laptop.shownPlaylists()).toEqual([commute]);
  expect(server.takeRequests()).toEqual([
   "list",
   `read ${vocabNodeId}`,
   `read ${practiceNodeId}`,
   `read ${videoNodeId}`,
   `read ${playlistsNodeId}`,
  ]);

  // Nothing changed: one small request per return, and none for a flush.
  await phone.sync();
  await laptop.sync();
  expect(server.takeRequests()).toEqual(["list", "list"]);
  await phone.push();
  await laptop.push();
  expect(server.takeRequests()).toEqual([]);
 });

 it("sends only the row that changed, and fetches at most once a minute", async () => {
  const server = createServer();
  const phone = await openDevice(server);
  phone.answer("存款", 0);
  phone.save();
  await phone.sync();
  server.takeRequests();

  phone.save({ sentenceIndex: 1 });
  await Promise.all([phone.catchUp(), phone.catchUp(), phone.push()]);
  expect(server.takeRequests()).toEqual([`write ${videoNodeId}`]);
 });

 it("keeps the concurrent changes of two devices", async () => {
  const server = createServer();
  const phone = await openDevice(server);
  const laptop = await openDevice(server);
  for (const device of [phone, laptop]) {
   device.rate(0, "again");
   device.save();
   await device.sync();
  }
  await phone.sync();

  phone.answer("存款", 0);
  phone.rate(0, "good");
  phone.save({ translations: ["Xin chào", "Tạm biệt"], savedAt: phone.history()[0]?.savedAt });
  vi.setSystemTime(Date.now() + 5_000);
  laptop.answer("汇款", 0);
  laptop.rate(1, "ok");
  laptop.save({ sentenceIndex: 7 });
  await Promise.all([phone.push()]);
  // The laptop learns of the phone's changes only when its writes are refused.
  await laptop.push();
  await phone.sync();

  for (const device of [phone, laptop]) {
   expect(Object.keys(device.words()).toSorted()).toEqual(["存款", "汇款"]);
   expect(device.ledger().sessions[0]?.ratings).toEqual({ "0": "good", "1": "ok" });
   expect(device.history()).toMatchObject([
    { sentenceIndex: 7, translations: ["Xin chào", "Tạm biệt"] },
   ]);
   // The scripts this device had with word timings still have them.
   expect(device.history()[0]?.segments).toEqual(video.segments);
  }
 });

 it("keeps the playlists of two devices, and the later change of one that both changed", async () => {
  const server = createServer();
  const phone = await openDevice(server);
  const laptop = await openDevice(server);
  phone.savePlaylist(commute);
  await phone.sync();
  await laptop.sync();

  phone.savePlaylist({ ...commute, name: "Tập gym" });
  vi.setSystemTime(Date.now() + 5_000);
  const longer = { ...commute, trackIds: [...commute.trackIds, "nhip-cau/l03-text"] };
  laptop.savePlaylist(longer);
  laptop.savePlaylist(evening);
  // The laptop writes first, so it is the older change that meets the later one on the server.
  await laptop.push();
  await phone.push();
  await laptop.sync();

  for (const device of [phone, laptop]) expect(device.shownPlaylists()).toEqual([longer, evening]);
 });

 it("deletes a playlist on every device, and brings it back on every device", async () => {
  const server = createServer();
  const phone = await openDevice(server);
  const laptop = await openDevice(server);
  phone.savePlaylist(commute);
  await phone.sync();
  await laptop.sync();

  laptop.deletePlaylist(commute.id);
  await laptop.push();
  // The phone still has the playlist and something new to send.
  phone.savePlaylist(evening);
  await phone.sync();
  await laptop.sync();
  for (const device of [phone, laptop]) expect(device.shownPlaylists()).toEqual([evening]);

  laptop.savePlaylist(commute);
  await laptop.push();
  await phone.sync();
  for (const device of [phone, laptop]) expect(device.shownPlaylists()).toEqual([commute, evening]);
 });

 it("merges again when another device writes between reading and writing", async () => {
  const server = createServer();
  const phone = await openDevice(server);
  const laptop = await openDevice(server);
  laptop.answer("汇款", 0);
  await laptop.sync();
  const laptopWords = server.rows.get(vocabNodeId);
  if (!laptopWords) throw new Error("The laptop did not write its words");
  server.rows.clear();
  server.takeRequests();

  phone.answer("存款", 0);
  server.beforeWrite = () => server.put(vocabNodeId, laptopWords);
  await phone.sync();

  expect(server.takeRequests()).toEqual([
   "list",
   `write ${vocabNodeId}`,
   `read ${vocabNodeId}`,
   `write ${vocabNodeId}`,
  ]);
  expect(server.rows.get(vocabNodeId)).toEqual({ revision: 2, state: { words: phone.words() } });
  expect(Object.keys(phone.words()).toSorted()).toEqual(["存款", "汇款"]);
 });

 it("gives up after three refused writes and succeeds the next time", async () => {
  const server = createServer();
  const phone = await openDevice(server);
  const intrude = () => {
   server.put(vocabNodeId, {
    revision: (server.rows.get(vocabNodeId)?.revision ?? 0) + 1,
    state: { words: {} },
   });
   server.beforeWrite = intrude;
  };
  server.beforeWrite = intrude;
  phone.answer("存款", 0);
  await phone.sync();
  expect(server.takeRequests().filter((request) => request.startsWith("write"))).toHaveLength(3);

  server.beforeWrite = () => {};
  await phone.sync();
  expect(server.rows.get(vocabNodeId)?.state).toEqual({ words: phone.words() });
 });

 it("works offline and catches up afterwards", async () => {
  const server = createServer();
  const phone = await openDevice(server);
  server.isOnline = false;
  phone.answer("存款", 0);
  phone.rate(1, "ok");
  await phone.sync();
  await phone.push();
  // Without a successful pull, a flush costs one failed request and not one per row.
  expect(server.takeRequests()).toEqual(["list", "list"]);
  expect(Object.keys(phone.words())).toEqual(["存款"]);

  server.isOnline = true;
  await phone.push();
  expect([...server.rows.keys()]).toEqual([vocabNodeId, practiceNodeId]);

  // A write whose answer got lost is recognised as its own.
  phone.answer("存款", 0);
  const { write } = server.transport;
  server.transport.write = async (document) => {
   await write(document);
   throw new TypeError("Failed to fetch");
  };
  await phone.push();
  server.transport.write = write;
  await phone.sync();
  expect(phone.words()["存款"]).toMatchObject({ seen: 2, wrong: 2 });
  expect(server.rows.get(vocabNodeId)).toEqual({ revision: 2, state: { words: phone.words() } });
 });

 it("stops at sign-out, also in the middle of a pass", async () => {
  const server = createServer();
  const laptop = await openDevice(server);
  laptop.answer("汇款", 0);
  await laptop.sync();

  const phone = await openDevice(server);
  const { read } = server.transport;
  server.transport.read = async (nodeId) => {
   const document = await read(nodeId);
   phone.signOut();
   return document;
  };
  await phone.sync();
  expect(phone.words()).toEqual({});
  server.takeRequests();
  phone.answer("存款", 0);
  await phone.push();
  await phone.sync();
  expect(server.takeRequests()).toEqual([]);
 });

 it("shows nothing of one account to the next one in the same browser", async () => {
  const storage = createStorage();
  const firstServer = createServer();
  const first = await openDevice(firstServer, { storage });
  first.answer("存款", 0);
  first.rate(1, "ok");
  first.save();
  first.savePlaylist(commute);
  await first.sync();
  first.signOut();

  const secondServer = createServer();
  const second = await openDevice(secondServer, { userId: "user-2", storage });
  await second.sync();
  expect(second.words()).toEqual({});
  expect(second.history()).toEqual([]);
  expect(second.ledger().sessions).toEqual([]);
  expect(second.shownPlaylists()).toEqual([]);
  expect(secondServer.rows.size).toBe(0);
 });

 it("sends an answer from right before sign-out once that learner signs in again", async () => {
  const storage = createStorage();
  const server = createServer();
  const before = await openDevice(server, { storage });
  before.answer("存款", 0);
  await before.sync();
  before.answer("存款", 0);
  before.signOut();
  await (await openDevice(createServer(), { userId: "user-2", storage })).sync();

  const after = await openDevice(server, { storage });
  await after.sync();
  expect(after.words()["存款"]).toMatchObject({ wrong: 2, seen: 2 });
  expect(server.rows.get(vocabNodeId)).toEqual({ revision: 2, state: { words: after.words() } });
 });

 it("leaves a copy it cannot read alone and still syncs the rest", async () => {
  const server = createServer();
  const newerFormat = { revision: 9, state: { words: {}, format: 2 } };
  server.put(vocabNodeId, newerFormat);
  const phone = await openDevice(server);
  phone.answer("存款", 0);
  phone.rate(1, "ok");
  await phone.sync();
  await phone.push();
  expect(server.rows.get(vocabNodeId)).toEqual(newerFormat);
  expect(Object.keys(phone.words())).toEqual(["存款"]);
  expect(server.rows.has(practiceNodeId)).toBe(true);
 });

 it("leaves playlists of a newer version of the app alone, and still keeps its own", async () => {
  const server = createServer();
  const newerPlaylist = { ...commute, createdAt: 1, updatedAt: 1, deleted: false, color: "red" };
  const newerFormat = { revision: 3, state: { playlists: [newerPlaylist] } };
  server.put(playlistsNodeId, newerFormat);
  const phone = await openDevice(server);
  phone.savePlaylist(evening);
  await phone.sync();
  await phone.push();
  expect(server.rows.get(playlistsNodeId)).toEqual(newerFormat);
  expect(phone.shownPlaylists()).toEqual([evening]);
 });

 it("does not count a copy as merged when the browser cannot store it", async () => {
  const server = createServer();
  const laptop = await openDevice(server);
  laptop.save({ sentenceIndex: 4 });
  await laptop.sync();

  const phone = await openDevice(server);
  phone.storage.isFull = true;
  await phone.sync();
  expect(phone.history()).toEqual([]);
  phone.storage.isFull = false;
  await phone.sync();
  expect(phone.history()).toMatchObject([{ sentenceIndex: 4 }]);
 });

 it("fetches playlists again that the browser could not store", async () => {
  const server = createServer();
  const laptop = await openDevice(server);
  laptop.savePlaylist(commute);
  await laptop.sync();

  const phone = await openDevice(server);
  phone.storage.isFull = true;
  await phone.sync();
  expect(phone.shownPlaylists()).toEqual([]);
  phone.storage.isFull = false;
  await phone.sync();
  expect(phone.shownPlaylists()).toEqual([commute]);
 });

 it("creates a row again that the server has lost, and refills an emptied browser", async () => {
  const server = createServer();
  const phone = await openDevice(server);
  phone.answer("存款", 0);
  phone.save();
  await phone.sync();

  server.rows.delete(vocabNodeId);
  await phone.sync();
  expect(server.rows.get(vocabNodeId)).toEqual({ revision: 1, state: { words: phone.words() } });

  phone.storage.removeItem("hanzihome:shadowing-progress:v1:user-1");
  await phone.sync();
  expect(phone.history()).toMatchObject([{ videoId: video.videoId }]);
 });

 it("exchanges only the thirty latest videos and drops none from the device", async () => {
  const server = createServer();
  const phone = await openDevice(server);
  for (let index = 0; index < 35; index += 1) {
   phone.save({
    videoId: `video-${String(index).padStart(5, "0")}`,
    savedAt: new Date(Date.UTC(2026, 10, 1, 0, index)).toISOString(),
   });
  }
  await phone.sync();
  expect(server.rows.size).toBe(30);
  expect(server.rows.has("sync:shadowing-video:video-00004")).toBe(false);
  expect(server.rows.has("sync:shadowing-video:video-00005")).toBe(true);
  expect(phone.history()).toHaveLength(35);

  const laptop = await openDevice(server);
  await laptop.sync();
  expect(laptop.history().map((entry) => entry.videoId)).toEqual(
   phone
    .history()
    .slice(0, 30)
    .map((entry) => entry.videoId),
  );
 });

 it.each([
  { name: "after the other device", isShared: false, opensFirst: false },
  { name: "before the other device", isShared: false, opensFirst: true },
  {
   name: "before the other device, which had opened it as well",
   isShared: true,
   opensFirst: true,
  },
 ])(
  "resumes at the position of the other device a video that was only opened here, syncing $name",
  async ({ isShared, opensFirst }) => {
   const server = createServer();
   const opened = { sentenceIndex: 0, positionMs: 0 };
   const laptop = await openDevice(server);
   if (isShared) {
    laptop.save(opened);
    await laptop.sync();
   }
   laptop.save({ sentenceIndex: 40, positionMs: 41_000 });

   // The captions are kept as soon as they are ready, before anything was practised or fetched.
   vi.setSystemTime(Date.now() + 1_000);
   const phone = await openDevice(server);
   phone.save(opened);
   const devices = opensFirst ? [phone, laptop] : [laptop, phone];
   for (const device of [...devices, ...devices]) await device.sync();
   for (const device of devices) {
    expect(device.history()).toMatchObject([{ sentenceIndex: 40, positionMs: 41_000 }]);
   }

   // Later on, going back to the start is the learner's own choice.
   phone.save(opened);
   await phone.push();
   await laptop.sync();
   expect(laptop.history()).toMatchObject([opened]);
  },
 );

 it("gives a new device the latest videos of a device that practised for long before", async () => {
  const server = createServer();
  const phone = await openDevice(server);
  const practise = (index: number) =>
   phone.save({
    videoId: `video-${String(index).padStart(5, "0")}`,
    savedAt: new Date(Date.UTC(2026, 10, 1, 0, index)).toISOString(),
   });
  for (let index = 0; index < 30; index += 1) practise(index);
  await phone.sync();
  practise(30);
  await phone.sync();
  expect(server.rows.size).toBe(31);

  const laptop = await openDevice(server);
  await laptop.sync();
  expect(laptop.history().map((entry) => entry.videoId)).toEqual(
   phone
    .history()
    .slice(0, 30)
    .map((entry) => entry.videoId),
  );
 });

 it("brings three devices to the same records whatever the order of events", async () => {
  // A fixed pseudo-random sequence, so a failure can be repeated.
  let seed = 7;
  const pick = (limit: number) => {
   seed = (seed * 48_271) % 2_147_483_647;
   return seed % limit;
  };
  const words = ["存款", "汇款", "取款"];
  const ratings = ["again", "ok", "good"] satisfies Parameters<
   Awaited<ReturnType<typeof openDevice>>["rate"]
  >[1][];
  for (let round = 0; round < 8; round += 1) {
   const server = createServer();
   const devices = [await openDevice(server), await openDevice(server), await openDevice(server)];
   const rated = new Set<string>();
   for (let step = 0; step < 80; step += 1) {
    vi.setSystemTime(Date.now() + pick(5_000));
    const device = devices[pick(3)] ?? devices[0];
    server.isOnline = pick(4) > 0;
    if (pick(5) === 0) server.beforeWrite = () => void server.rows.delete(practiceNodeId);
    const sentence = pick(6);
    switch (pick(5)) {
     case 0:
      device?.answer(words[pick(3)] ?? "", pick(2) * 100);
      break;
     case 1:
      device?.rate(sentence, ratings[pick(3)] ?? "ok");
      rated.add(String(sentence));
      break;
     case 2:
      device?.save({ sentenceIndex: sentence });
      break;
     case 3:
      await device?.push();
      break;
     default:
      await device?.sync();
    }
   }
   server.isOnline = true;
   server.beforeWrite = () => {};
   for (const device of [...devices, ...devices]) await device.sync();

   const [first, ...others] = devices;
   for (const device of others) {
    expect(device.words()).toEqual(first?.words());
    expect(device.ledger()).toEqual(first?.ledger());
    expect(device.history().map(({ segments: _segments, ...entry }) => entry)).toEqual(
     first?.history().map(({ segments: _segments, ...entry }) => entry),
    );
   }
   expect(new Set(Object.keys(first?.ledger().sessions[0]?.ratings ?? {}))).toEqual(rated);
   server.takeRequests();
   for (const device of devices) await device.sync();
   expect(server.takeRequests()).toEqual(["list", "list", "list"]);
  }
 });
});
