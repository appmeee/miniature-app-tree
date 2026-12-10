import { describe, it, expect } from "vitest";
import { formatSetupServicePrice, setupServicePriceUsd } from "../setup-service";

describe("setup service price", () => {
  it("is unset until the owner decides the amount", () => {
    expect(setupServicePriceUsd).toBeNull();
  });

  it("formats a whole amount in US dollars without decimals", () => {
    expect(formatSetupServicePrice(1234)).toBe("$1,234");
  });

  it("keeps cents for an amount that is not whole", () => {
    expect(formatSetupServicePrice(99.5)).toBe("$99.50");
  });
});
