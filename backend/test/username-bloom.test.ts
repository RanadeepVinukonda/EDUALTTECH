import { describe, expect, it } from "vitest";
import { buildUsernameBloom, bloomHasBit } from "../src/lib/username-bloom.js";

describe("username Bloom filter", () => {
  it("never produces a false negative for inserted usernames", () => {
    const names = ["ranadeep", "rohan_v", "anya.k", "mentor_ai_01"];
    const { bytes } = buildUsernameBloom(names);

    for (const name of names) {
      expect(bloomHasBit(bytes, name)).toBe(true);
      expect(bloomHasBit(bytes, name.toUpperCase())).toBe(true);
    }
  });

  it("correctly rejects definitely-unseen usernames in O(1)", () => {
    const { bytes } = buildUsernameBloom(["alice_1", "bob_2"]);
    expect(bloomHasBit(bytes, "completely_fresh_handle_999")).toBe(false);
  });
});
