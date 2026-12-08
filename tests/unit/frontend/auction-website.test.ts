import { describe, expect, it } from "vitest";
import { auctionWebsite } from "../../../src/components/AuctionsPage";
import { safeReturnPath } from "../../../src/auth/returnPath";

describe("auction directory security helpers", () => {
  it("allows HTTPS links without credentials", () => {
    expect(auctionWebsite("https://example.com/auction")).toBe("https://example.com/auction");
    for (const value of ["javascript:alert(1)", "http://example.com", "https://name:password@example.com", "//example.com"]) expect(auctionWebsite(value)).toBeNull();
  });
  it("restores only the internal auctions page after sign-in", () => {
    expect(safeReturnPath("/auctions")).toBe("/auctions/");
    expect(safeReturnPath("https://example.com/auctions/")).toBe("/");
  });
});
