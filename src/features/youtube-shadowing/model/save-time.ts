/**
 * The time of a save that replaces the one made at `previous`. It is always the later of the two:
 * a clock that was set back, or a faster clock on the learner's other device, must not make newer
 * work look older when the devices' copies are merged.
 */
export function nextSaveTime(previous: string, now: string) {
 const earliest = Date.parse(previous) + 1;
 return Date.parse(now) >= earliest ? now : new Date(earliest).toISOString();
}
