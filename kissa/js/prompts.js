// Kissa: writing prompts ("Today's opening line"). The lists live in i18n/*.js (`prompts`, 60 each, one per kind in the same order);
// game.promptOfDay(today, list) picks one per day. This is the English list, the fallback for every language.
import en from "../i18n/en.js";

/** 60 English prompts, each {text, kind}. */
export const PROMPTS = en.prompts;
