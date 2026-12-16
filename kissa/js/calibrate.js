// Kissa: decision calibration. Pure maths: "when I was N% sure, how often was I right?"
// A fork counts when it has a confidence (50..100) and an answer to "Did it turn out as you expected?" (yes 1, partly 0.5, no 0).
export const LEVELS = [50, 60, 70, 80, 90, 100];
const SCORE = { yes: 1, partly: 0.5, no: 0 };

/** 1, 0.5 or 0 for an answer; null for anything else. */
export const scoreOf = (turned) => (Object.hasOwn(SCORE, turned) ? SCORE[turned] : null);

/**
 * { answered, buckets: [{confidence, n, right, rate}] (only buckets with n >= 1, lowest confidence first),
 *   meanConfidence, rate (0..1 overall, or null), tone: "over" | "under" | "close" | null (null under 5 answers) }.
 * `right` is the sum of scores (partly = 0.5); `rate` = right / n.
 */
export function calibrate(entries) {
  const by = new Map();
  for (const e of entries || []) {
    const c = e && e.decision && e.decision.confidence, s = e && e.review ? scoreOf(e.review.turned) : null;
    if (!LEVELS.includes(c) || s === null) continue;
    const b = by.get(c) || { confidence: c, n: 0, right: 0 };
    b.n++; b.right += s; by.set(c, b);
  }
  const buckets = [...by.values()].sort((a, b) => a.confidence - b.confidence).map((b) => ({ ...b, rate: b.right / b.n }));
  const answered = buckets.reduce((s, b) => s + b.n, 0);
  const rate = answered ? buckets.reduce((s, b) => s + b.right, 0) / answered : null;
  const meanConfidence = answered ? buckets.reduce((s, b) => s + b.confidence * b.n, 0) / answered : null;
  const gap = answered ? rate - meanConfidence / 100 : 0;
  return { answered, buckets, meanConfidence, rate, tone: answered < 5 ? null : gap < -0.1 ? "over" : gap > 0.1 ? "under" : "close" };
}
