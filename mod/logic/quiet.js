const SMALL_TALK = new Set(["work", "idle"]);

/** Whether the speech box shows. Closing it ends the small talk; news still gets through. */
export class Quiet {
  constructor(on) {
    this.on = on;
    this.closed = new Set(); // news closed by hand; Mind passes over it, and forgets it once it is over
  }

  hears({ key }) {
    return !this.closed.has(key) && !(this.on && SMALL_TALK.has(key));
  }

  close({ key }) {
    this.on = true;
    if (!SMALL_TALK.has(key)) this.closed.add(key);
  }

  open() {
    this.on = false;
    this.closed.clear();
  }
}
