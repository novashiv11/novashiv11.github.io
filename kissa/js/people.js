// Kissa: the people book. Pure and deterministic: dates, "last scene together", the Today line and the relationship arc.
// No DOM, no storage, no clock: callers pass `today` ("YYYY-MM-DD"). 29 Feb is kept on 28 Feb in a year without one.
import { t } from "./i18n.js";
import { daysBetween } from "./model.js";
import { feelByMonthOf } from "./links.js";

const P = (n) => String(n).padStart(2, "0");
export const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
/** The date of day {m, d} in year y ("YYYY-MM-DD"); 29 Feb falls on 28 Feb when y is not a leap year. */
export function occurrence(day, y) {
  const d = day.m === 2 && day.d === 29 && !isLeap(y) ? 28 : day.d;
  return `${String(y).padStart(4, "0")}-${P(day.m)}-${P(d)}`;
}
/** The first date on or after `today` on which the day falls. */
export function nextOccurrence(day, today) {
  const y = Number(today.slice(0, 4)), o = occurrence(day, y);
  return o >= today ? o : occurrence(day, y + 1);
}
/** Whole days from `today` until the day next falls (0 = today). */
export const daysUntil = (day, today) => daysBetween(today, nextOccurrence(day, today));
/** Years from the day's own year to the year of `ymd` (the age a birthday brings, the years an anniversary marks), or null when the year is unknown or in the future. */
export function yearsAt(day, ymd) {
  if (!day.y) return null;
  const n = Number(ymd.slice(0, 4)) - day.y;
  return n >= 1 ? n : null;
}
/** Years completed as of `today` (what "{n} years old" means), or null without a year. A birthday later this year has not happened yet. */
export function yearsNow(day, today) {
  if (!day.y) return null;
  const y = Number(today.slice(0, 4)), n = y - day.y - (occurrence(day, y) > today ? 1 : 0);
  return n >= 0 ? n : null;
}
/** The reader's setting "days before": a whole number 0..7, anything else is 0 (on the day). */
export const leadOf = (v) => (Number.isInteger(v) && v >= 0 && v <= 7 ? v : 0);

/** Days that fall within `lead` days of today (not for characters off stage): [{castId, name, day, inDays, years}], soonest first, then by name. */
export function dueDays(cast, today, lead = 0) {
  const out = [];
  for (const c of cast || []) {
    if (!c || c.archived) continue;
    for (const day of c.days || []) {
      const inDays = daysUntil(day, today);
      if (inDays <= lead) out.push({ castId: c.id, name: c.name, day, inDays, years: yearsAt(day, nextOccurrence(day, today)) });
    }
  }
  return out.sort((a, b) => a.inDays - b.inDays || a.name.localeCompare(b.name) || a.day.m - b.day.m || a.day.d - b.day.d);
}

/** How long ago: {unit: "today"|"yesterday"|"days"|"weeks"|"months"|"years", n}. Gentle rounding down; a future date counts as today. */
export function ago(date, today) {
  const days = Math.max(0, daysBetween(date, today));
  if (days === 0) return { unit: "today", n: 0 };
  if (days === 1) return { unit: "yesterday", n: 1 };
  if (days < 7) return { unit: "days", n: days };
  if (days < 30) return { unit: "weeks", n: Math.floor(days / 7) };
  if (days < 365) return { unit: "months", n: Math.floor(days / 30.4375) };
  const y = Number(today.slice(0, 4)) - Number(date.slice(0, 4)) - (today.slice(5) < date.slice(5) ? 1 : 0); // whole calendar years
  return { unit: "years", n: Math.max(1, y) };
}
const happened = (e) => !e.status || e.status === "happened";
/** The newest page that happened with this character (not after today): {entry, unit, n} or null. */
export function lastScene(castId, entries, today) {
  let best = null;
  for (const e of entries || []) {
    if (!(e.castIds || []).includes(castId) || !happened(e) || e.date > today) continue;
    if (!best || e.date > best.date || (e.date === best.date && String(e.createdAt || "") > String(best.createdAt || ""))) best = e;
  }
  return best ? { entry: best, ...ago(best.date, today) } : null;
}

/** Feel over time on the pages with this character: {months (last 36), n pages with a feel, trend "up"|"down"|"steady"|null (needs 2 months)}. */
export function arc(castId, entries, today) {
  const mine = (entries || []).filter((e) => (e.castIds || []).includes(castId) && happened(e) && e.date <= today && typeof e.feel === "number")
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
  const months = feelByMonthOf(mine).slice(-36);
  let trend = null;
  if (months.length >= 2) {
    const mean = (l) => l.reduce((s, e) => s + e.feel, 0) / l.length, half = Math.ceil(mine.length / 2);
    const d = mean(mine.slice(half)) - mean(mine.slice(0, half));
    trend = d >= 0.5 ? "up" : d <= -0.5 ? "down" : "steady";
  }
  return { months, n: mine.length, trend };
}

/** A copy of the list with item i moved one place up (dir -1) or down (+1); the same order when it cannot move. */
export function move(list, i, dir) {
  const j = i + dir, out = [...list];
  if (i < 0 || i >= out.length || j < 0 || j >= out.length) return out;
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

// ---------- words (these need the active language) ----------
/** "14 March", or "14 March 1990" when the year is known (29 Feb always has its day, whatever the year). */
export const fmtDay = (day, locale) => (day.y ? new Date(day.y, day.m - 1, day.d) : new Date(2000, day.m - 1, day.d)).toLocaleDateString(locale, { day: "numeric", month: "long", ...(day.y ? { year: "numeric" } : {}) });
/** The day's own name: its label, else Birthday / Anniversary. */
export const dayName = (day) => day.label || t(`people.day.${day.kind}`);
/** "5 years old" for a birthday, "5 years" for the others; "" without a year. */
export function yearsText(day, today) {
  const n = yearsNow(day, today);
  return n === null ? "" : t(day.kind === "birthday" ? "people.age" : "people.years", { n });
}
export const whenText = (inDays) => (inDays === 0 ? t("people.when.today") : inDays === 1 ? t("people.when.tomorrow") : t("people.when.in", { n: inDays }));
/** The gentle Today line for one due day, e.g. "Asha's birthday today · turns 34". */
export function lineText(r) {
  const when = whenText(r.inDays), d = r.day;
  const base = d.kind === "birthday" && !d.label ? t("people.line.birthday", { name: r.name, when }) : d.kind === "anniversary" && !d.label ? t("people.line.anniversary", { name: r.name, when }) : t("people.line.day", { name: r.name, label: dayName(d), when });
  const tail = r.years ? t(d.kind === "birthday" ? "people.turns" : "people.years", { n: r.years }) : "";
  return tail ? `${base} · ${tail}` : base;
}
