import { describe, expect, it, vi } from "vitest";
import {
  type SaveSnapshot,
  type SaveStatus,
  SingleFlightSaveQueue,
} from "../../../client/src/hooks/saveQueue";

const initial: SaveSnapshot = { title: "Doc", contentHtml: "<p>Start</p>" };

describe("single-flight autosave", () => {
  it("saves edits made during an in-flight request as a latest-snapshot follow-up", async () => {
    const saves: Array<{ snapshot: SaveSnapshot; resolve: () => void }> = [];
    const statuses: SaveStatus[] = [];
    const queue = new SingleFlightSaveQueue(initial, {
      save: (snapshot) =>
        new Promise((resolve) => {
          saves.push({ snapshot, resolve: () => resolve(undefined) });
        }),
      onStatus: (status) => statuses.push(status),
      delay: 10000,
    });
    queue.update({ contentHtml: "<p>First</p>" });
    const firstFlush = queue.flush();
    queue.update({ contentHtml: "<p>Latest keystrokes</p>" });
    saves[0].resolve();
    await firstFlush;
    await vi.waitFor(() => expect(saves).toHaveLength(2));
    expect(saves[1].snapshot.contentHtml).toBe("<p>Latest keystrokes</p>");
    saves[1].resolve();
    await vi.waitFor(() => expect(statuses.at(-1)).toBe("saved"));
    expect(saves).toHaveLength(2);
  });
  it("keeps a failed save dirty without an automatic retry loop", async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(undefined);
    const statuses: SaveStatus[] = [];
    const queue = new SingleFlightSaveQueue(initial, {
      save,
      onStatus: (status) => statuses.push(status),
    });
    queue.update({ title: "Retry me" });
    await queue.flush();
    expect(statuses.at(-1)).toBe("error");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(save).toHaveBeenCalledTimes(1);
    await queue.flush();
    expect(save).toHaveBeenCalledTimes(2);
    expect(statuses.at(-1)).toBe("saved");
  });
  it("flushes against the original document with keepalive only during navigation", async () => {
    const saves: Array<{ id: string; keepalive: boolean }> = [];
    const queue = new SingleFlightSaveQueue(initial, {
      save: async (_snapshot, keepalive) => {
        saves.push({ id: "doc-A", keepalive });
      },
      onStatus: () => undefined,
    });
    queue.update({ contentHtml: "<p>Normal save</p>" });
    await queue.flush();
    queue.update({ contentHtml: "<p>Do not lose this</p>" });
    queue.dispose();
    await vi.waitFor(() => expect(saves).toHaveLength(2));
    expect(saves).toEqual([
      { id: "doc-A", keepalive: false },
      { id: "doc-A", keepalive: true },
    ]);
  });
});
