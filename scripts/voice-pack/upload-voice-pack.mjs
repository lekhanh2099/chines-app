// Uploads public/audio/voice-pack to the public Supabase Storage bucket "voice-pack".
// Usage: NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/voice-pack/upload-voice-pack.mjs
// Run name-voice-pack.mts first. Creates the bucket when it is missing, uploads only the clips the
// bucket lacks, then index.tsv and manifest.json. A clip's name ends in a hash of its text, so a
// file never changes and can be cached for a year.
// Everything goes under the VOICE_PACK_REVISION folder, which the app reads at
// <NEXT_PUBLIC_SUPABASE_URL>/storage/v1/object/public/voice-pack/<revision>.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { createClient } from "@supabase/supabase-js";

import { VOICE_PACK_REVISION } from "../../src/lib/speech/voice-pack-key.ts";

const BUCKET = "voice-pack";
const PARALLEL_UPLOADS = 8;
const packDir = join(process.cwd(), "public/audio/voice-pack");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !secretKey) throw new Error("set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY");

const storage = createClient(url, secretKey, { auth: { persistSession: false } }).storage;

const bucketOptions = {
 public: true,
 allowedMimeTypes: ["audio/mpeg", "application/json", "text/plain"],
 fileSizeLimit: "2MB",
};
const { data: bucket } = await storage.getBucket(BUCKET);
const { error: bucketError } = bucket
 ? await storage.updateBucket(BUCKET, bucketOptions)
 : await storage.createBucket(BUCKET, bucketOptions);
if (bucketError) throw bucketError;
if (!bucket) console.log(`created public bucket ${BUCKET}`);

async function listNames(folder) {
 const names = new Set();
 for (let offset = 0; ; offset += 1000) {
  const { data, error } = await storage.from(BUCKET).list(folder, { limit: 1000, offset });
  if (error) throw error;
  for (const entry of data) names.add(entry.name);
  if (data.length < 1000) return names;
 }
}

async function uploadAll(files, options) {
 let done = 0;
 let failed = 0;
 const queue = [...files];
 async function worker() {
  for (let file = queue.shift(); file; file = queue.shift()) {
   const { error } = await storage
    .from(BUCKET)
    .upload(`${VOICE_PACK_REVISION}/${file}`, readFileSync(join(packDir, file)), {
     ...options,
     upsert: true,
    });
   if (error) {
    failed += 1;
    console.error(`${file}: ${error.message}`);
   }
   done += 1;
   if (done % 500 === 0) console.log(`${done}/${files.length}`);
  }
 }
 await Promise.all(Array.from({ length: PARALLEL_UPLOADS }, worker));
 return failed;
}

let failed = 0;
const manifest = JSON.parse(readFileSync(join(packDir, "manifest.json"), "utf8"));
for (const language of ["zh", "vi"]) {
 const existing = await listNames(`${VOICE_PACK_REVISION}/${language}`);
 const missing = Object.values(manifest[language])
  .map((stem) => `${stem}.mp3`)
  .filter((name) => !existing.has(name))
  .map((name) => `${language}/${name}`);
 console.log(`${language}: ${existing.size} in bucket, uploading ${missing.length}`);
 failed += await uploadAll(missing, { contentType: "audio/mpeg", cacheControl: "31536000" });
}

// The manifest goes last, so it never lists a clip the bucket does not have yet.
if (failed === 0) {
 failed += await uploadAll(["index.tsv"], { contentType: "text/plain", cacheControl: "300" });
 failed += await uploadAll(["manifest.json"], {
  contentType: "application/json",
  cacheControl: "300",
 });
}
console.log(failed === 0 ? "voice pack uploaded" : `${failed} uploads failed; run again`);
process.exitCode = failed === 0 ? 0 : 1;
