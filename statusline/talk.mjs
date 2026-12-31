const SAID = 140, REPLIED = 200;

const textOf = (content) => (typeof content === "string" ? content
  : Array.isArray(content) ? content.filter((part) => part?.type === "text").map((part) => part.text).join(" ") : "");

/** Markdown to one short plain line; empty when there is nothing to show. */
function plain(text, length) {
  const line = text.replace(/\[Image #\d+\]/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(#{1,6}|[-*>])\s+/gm, "").replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim();
  const letters = [...line];
  return letters.length > length ? letters.slice(0, length).join("") + "…" : line;
}

function saidIn(entry) {
  if (entry.isMeta || entry.isSidechain) return "";
  const { origin, content } = entry.attachment?.type === "queued_command"
    ? { origin: entry.attachment.origin, content: entry.attachment.prompt }
    : { origin: entry.type === "user" ? entry.origin : null, content: entry.message?.content };
  // Herdr types other agents' messages in as if a person did.
  const text = origin?.kind === "human" ? textOf(content) : "";
  return /^\s*<hc from=/.test(text) ? "" : text;
}

const repliedIn = (entry) => (entry.type === "assistant" && !entry.isSidechain ? textOf(entry.message?.content) : "");

/** The last thing the person said and how the agent's last words begin, from a transcript's lines; `full` has both whole. */
export function lastTalk(lines) {
  let said = null, replied = null;
  const full = { said: null, replied: null };
  for (let i = lines.length - 1; i >= 0 && !(said && replied); i--) {
    let entry;
    try {
      entry = JSON.parse(lines[i]);
    } catch {
      continue; // cut off, or empty
    }
    if (!said) {
      const text = saidIn(entry ?? {});
      if ((said = plain(text, SAID) || null)) full.said = text;
    }
    if (!replied) {
      const text = repliedIn(entry ?? {});
      if ((replied = plain(text, REPLIED) || null)) full.replied = text;
    }
  }
  return { said, replied, full };
}
