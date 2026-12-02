import { describe, expect, it } from "vitest";
import { formatEth, relTime, shortAddr, timeLeft } from "../src/lib/format";
import { sigilCells, SIGIL_PALETTE } from "../src/ui/sigilCells";

const ETH = 10n ** 18n;

describe("formatEth", () => {
  it("formats whole and fractional amounts without trailing zeros", () => {
    expect(formatEth((2n * ETH).toString())).toBe("2");
    expect(formatEth((ETH / 2n).toString())).toBe("0.5");
    expect(formatEth("0")).toBe("0");
  });
  it("rounds half-up to maxDp decimals", () => {
    expect(formatEth("1234567890123456789")).toBe("1.2346");
    expect(formatEth("1234567890123456789", 2)).toBe("1.23");
    expect(formatEth("1995000000000000000", 2)).toBe("2");
    expect(formatEth("1499999999999999999", 0)).toBe("1");
    expect(formatEth("1500000000000000000", 0)).toBe("2");
  });
  it("keeps full precision when maxDp is 18", () => {
    expect(formatEth("1234567890123456789", 18)).toBe("1.234567890123456789");
  });
});

describe("timeLeft", () => {
  const now = Date.parse("2026-12-03T00:00:00Z");
  it("reports days and hours", () => {
    const deadline = new Date(now + (2 * 86_400_000 + 4 * 3_600_000 + 5 * 60_000)).toISOString();
    expect(timeLeft(deadline, now)).toBe("2d 4h left");
  });
  it("reports hours and minutes, then minutes", () => {
    expect(timeLeft(new Date(now + 5 * 3_600_000 + 12 * 60_000).toISOString(), now)).toBe("5h 12m left");
    expect(timeLeft(new Date(now + 12 * 60_000).toISOString(), now)).toBe("12m left");
  });
  it("reports expired at or after the deadline", () => {
    expect(timeLeft(new Date(now).toISOString(), now)).toBe("expired");
    expect(timeLeft(new Date(now - 1000).toISOString(), now)).toBe("expired");
  });
});

describe("relTime", () => {
  const now = Date.parse("2026-12-03T00:00:00Z");
  it("formats past times coarsely", () => {
    expect(relTime(new Date(now - 10_000).toISOString(), now)).toBe("just now");
    expect(relTime(new Date(now - 5 * 60_000).toISOString(), now)).toBe("5m ago");
    expect(relTime(new Date(now - 3 * 3_600_000).toISOString(), now)).toBe("3h ago");
    expect(relTime(new Date(now - 2 * 86_400_000).toISOString(), now)).toBe("2d ago");
  });
});

describe("shortAddr", () => {
  it("shortens long addresses", () => {
    expect(shortAddr("0x1234567890abcdef1234567890abcdef12345678")).toBe("0x1234…5678");
  });
});

describe("sigilCells", () => {
  const addr = "0x1234567890abcdef1234567890abcdef12345678";
  it("is deterministic for the same address", () => {
    expect(sigilCells(addr)).toEqual(sigilCells(addr));
    expect(sigilCells(addr.toUpperCase().replace("0X", "0x"))).toEqual(sigilCells(addr));
  });
  it("produces a 5x5 grid mirrored left to right", () => {
    const { cells, color } = sigilCells(addr);
    expect(cells).toHaveLength(5);
    for (const row of cells) {
      expect(row).toHaveLength(5);
      expect(row[3]).toBe(row[1]);
      expect(row[4]).toBe(row[0]);
    }
    expect(SIGIL_PALETTE).toContain(color);
  });
  it("differs between addresses", () => {
    const other = "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd";
    expect(sigilCells(other)).not.toEqual(sigilCells(addr));
  });
});
