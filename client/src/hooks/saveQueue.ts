export type SaveStatus = "saved" | "unsaved" | "saving" | "error";
export interface SaveSnapshot {
  title: string;
  contentHtml: string;
}

type SaveOptions = {
  save: (snapshot: SaveSnapshot, keepalive: boolean) => Promise<unknown>;
  onStatus: (status: SaveStatus) => void;
  onSaved?: (snapshot: SaveSnapshot) => void;
  delay?: number;
};

export class SingleFlightSaveQueue {
  private snapshot: SaveSnapshot;
  private dirty = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | null = null;
  private readonly delay: number;

  constructor(
    initial: SaveSnapshot,
    private options: SaveOptions,
  ) {
    this.snapshot = { ...initial };
    this.delay = options.delay ?? 600;
  }

  update(patch: Partial<SaveSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.dirty = true;
    this.options.onStatus("unsaved");
    this.schedule(this.delay);
  }

  private schedule(delay: number): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  async flush(keepalive = false): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    if (this.running) {
      await this.running;
      if (this.dirty) return this.flush(keepalive);
      return;
    }
    if (!this.dirty) return;

    const snapshot = { ...this.snapshot };
    this.dirty = false;
    this.options.onStatus("saving");
    const request = this.options.save(snapshot, keepalive);
    this.running = request.then(
      () => undefined,
      () => undefined,
    );
    let succeeded = false;
    try {
      await request;
      succeeded = true;
      this.options.onSaved?.(snapshot);
      this.options.onStatus(this.dirty ? "unsaved" : "saved");
    } catch {
      this.dirty = true;
      this.options.onStatus("error");
    } finally {
      this.running = null;
      if (succeeded && this.dirty) this.schedule(0);
    }
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    void this.flush(true);
  }
}
