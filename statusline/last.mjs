// `node last.mjs <transcript>`: prints the end of a Claude Code conversation for the sidebar's
// card. Transcripts grow to tens of MB, so it reads backwards from the end. Stores nothing.
import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { lastTalk } from "./talk.mjs";

const FIRST = 512 * 1024, MOST = 16 * 1024 * 1024;

function read(path) {
  const file = openSync(path, "r");
  try {
    const { size } = fstatSync(file);
    for (let length = FIRST; ; length *= 4) {
      const take = Math.min(length, size, MOST), bytes = Buffer.alloc(take);
      readSync(file, bytes, 0, take, size - take);
      const talk = lastTalk(bytes.toString("utf8").split("\n"));
      if ((talk.said && talk.replied) || take === size || take === MOST) return talk;
    }
  } finally {
    closeSync(file);
  }
}

let talk = lastTalk([]);
try {
  talk = read(process.argv[2]);
} catch {
  // Gone or unreadable: the card just leaves it out.
}
process.stdout.write(JSON.stringify(talk));
