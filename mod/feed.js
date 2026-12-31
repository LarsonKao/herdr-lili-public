import { exec, home, readTextFile, watchFolder, window as appWindow } from "herdr";
import { content } from "./content.js";
import { latestUsage, parseRecord } from "./logic/records.js";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const local = (address) => /^t[0-9a-z]+$/i.test(address);
const bare = (record) => JSON.stringify({ ...record, at: 0 });

/**
 * What Herdr itself does not know: Claude Code's numbers, git and the account.
 * `terminals()` names whose records to read; `folders()`, when given, which folders
 * to ask git about, and turns the account on.
 */
export class Feed {
  constructor({ terminals, folders = null }) {
    this.terminals = terminals;
    this.folders = folders;
    this.dir = `${home()}/.local/state/herdr-ui/terminals`;
    this.records = new Map();
    this.usage = { fiveHour: null, week: null };
    this.git = new Map(); // folder -> { ahead, behind }
    this.account = null;
    this.talk = new Map(); // address -> { said, replied, full }, only while Herdr runs
    this.asked = new Map(); // what -> when it was last asked
    this.watching = false;
    this.busy = false;
  }

  start(cx, onChange) {
    this.onChange = onChange;
    this.poll(cx);
    cx.timer.every(10 * SECOND, (cx) => this.poll(cx));
  }

  poll(cx) {
    if (appWindow()?.visible === false) return;
    if (!this.watching) this.watch(cx);
    if (this.busy) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      try {
        let changed = await this.readRecords(this.terminals());
        if (this.folders) {
          for (const folder of this.folders()) changed = (await this.askGit(folder)) || changed;
          changed = (await this.askAccount()) || changed;
        }
        if (changed) this.onChange(cx);
      } finally {
        this.busy = false;
      }
    });
  }

  // The folder may not exist yet; the next poll tries again.
  watch(cx) {
    this.watching = true;
    cx.spawn(async (cx) => {
      try {
        for (;;) {
          const paths = await watchFolder(this.dir);
          if (appWindow()?.visible === false) continue;
          const names = paths.map((path) => path.split(/[\\/]/).pop());
          // The folder itself means that too much changed to list.
          const touched = this.terminals().filter((address) => names.includes(`${address}.json`) || names.includes("terminals"));
          if (await this.readRecords(touched)) this.onChange(cx);
        }
      } catch {
        this.watching = false;
      }
    });
  }

  async readRecords(addresses) {
    let changed = false;
    for (const address of addresses.filter(local)) {
      const record = parseRecord(await readTextFile(`${this.dir}/${address}.json`).catch(() => null));
      if (!record) continue; // keep the last good one
      changed ||= bare(record) !== bare(this.records.get(address));
      this.records.set(address, record);
    }
    const usage = latestUsage(this.records.values());
    changed ||= JSON.stringify(usage) !== JSON.stringify(this.usage);
    this.usage = usage;
    return changed;
  }

  due(what, every = MINUTE) {
    const now = Date.now();
    if (now - (this.asked.get(what) ?? 0) < every) return false;
    this.asked.set(what, now);
    return true;
  }

  async askGit(folder) {
    if (!this.due(folder)) return false;
    let next = null;
    try {
      const { code, stdout } = await exec("git", ["rev-list", "--left-right", "--count", "@{upstream}...HEAD"], { cwd: folder, timeout: 5000 });
      const [behind, ahead] = stdout.trim().split(/\s+/).map(Number);
      if (code === 0) next = { ahead, behind };
    } catch {
      // Not a repository, no upstream, or no git: no numbers.
    }
    const changed = JSON.stringify(next) !== JSON.stringify(this.git.get(folder) ?? null);
    this.git.set(folder, next);
    return changed;
  }

  /** The end of a terminal's conversation, for its card. */
  askTalk(address, cx) {
    const transcript = this.records.get(address)?.transcript;
    if (!transcript || !this.due(`talk ${address}`, 5 * SECOND)) return;
    cx.spawn(async (cx) => {
      try {
        const { node } = JSON.parse(await readTextFile(`${home()}/.config/herdr-ui/config.json`));
        const { code, stdout } = await exec(node, [`${home()}/.config/herdr-ui/statusline/last.mjs`, transcript], { timeout: 5000 });
        if (code !== 0) return;
        this.talk.set(address, JSON.parse(stdout));
        this.onChange(cx);
      } catch {
        // The card shows everything else.
      }
    });
  }

  async askAccount() {
    const { accountCommand } = content.settings;
    if (!this.due(`account ${accountCommand}`)) return false;
    let next = null;
    try {
      const { code, stdout } = await exec(accountCommand[0], accountCommand.slice(1), { timeout: 3000 });
      if (code === 0) next = stdout.replace(/\x1b\[[\d;]*m/g, "").trim().replace(/^◆\s*/, "") || null;
    } catch {
      // Without a command, or when it fails, the account is not shown.
    }
    const changed = next !== this.account;
    this.account = next;
    return changed;
  }
}
