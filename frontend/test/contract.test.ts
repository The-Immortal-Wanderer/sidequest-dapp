import { describe, expect, it } from "vitest";
import { contractInterface, explainError, FRIENDLY } from "../src/lib/contract";

describe("explainError", () => {
  it("decodes our custom errors into friendly messages", () => {
    const data = contractInterface.encodeErrorResult("NothingToWithdraw", []);
    expect(explainError({ data })).toBe(FRIENDLY.NothingToWithdraw);
    expect(explainError({ data })).toBe("No loot to claim yet.");
  });
  it("decodes errors that carry arguments", () => {
    const data = contractInterface.encodeErrorResult("WrongStatus", [3, 2]);
    expect(explainError({ data })).toBe(FRIENDLY.WrongStatus);
  });
  it("detects a wallet rejection", () => {
    expect(explainError({ code: "ACTION_REJECTED" })).toBe("You rejected the request in your wallet.");
    expect(explainError({ code: 4001 })).toBe("You rejected the request in your wallet.");
  });
  it("falls back to the RPC message", () => {
    expect(explainError({ shortMessage: "network error" })).toBe("network error");
  });
});
