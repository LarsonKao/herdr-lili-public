import { fill } from "./text.js";

let words = {};

/** Every text on screen, by key. What `chosen` leaves out, or has wrong, comes from `base`. */
export function setWords(base, chosen) {
  words = { ...base };
  for (const [key, text] of Object.entries(chosen ?? {})) if (typeof text === "string" && text !== "") words[key] = text;
}

export const word = (key, values) => fill(words[key] ?? key, values);

/** What is wrong with a pack, from one of its `problems`. */
export const problemText = ({ code, topic, word: unknown, ...values }) =>
  word(`problem.${code}`, { ...values, ...(topic && { topic: word(`topic.${topic}`) }), ...(unknown && { word: `{${unknown}}` }) });
