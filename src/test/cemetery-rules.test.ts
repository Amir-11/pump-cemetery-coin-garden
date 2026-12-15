import { describe, expect, it } from "vitest";

import { PLOTS, gatePose, isWalkable, placeGraves, plotById, step, GRAVES_PER_SECTION } from "@/game/sim/layout";
import { mockCemetery } from "@/game/sim/mock";
import { isDeadPumpBag, sizeForRank } from "@/game/sim/rules";

const PUMP = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFpump";

describe("dead bag rule", () => {
  it("buries a held Pump.fun coin under $5,000 market cap", () => {
    expect(isDeadPumpBag({ mint: PUMP, balance: 10, marketCap: 4999 })).toBe(true);
  });
  it("leaves a coin at or above $5,000 alone", () => {
    expect(isDeadPumpBag({ mint: PUMP, balance: 10, marketCap: 5000 })).toBe(false);
  });
  it("ignores coins that are not from Pump.fun", () => {
    expect(isDeadPumpBag({ mint: "So11111111111111111111111111111111111111112", balance: 10, marketCap: 100 })).toBe(false);
  });
  it("ignores coins no longer held", () => {
    expect(isDeadPumpBag({ mint: PUMP, balance: 0, marketCap: 100 })).toBe(false);
  });
  it("buries a held coin with no market left", () => {
    expect(isDeadPumpBag({ mint: PUMP, balance: 1, marketCap: null })).toBe(true);
  });
});

describe("grave sizing", () => {
  it("gives the biggest bag the largest monument and dust the smallest stone", () => {
    const biggest = sizeForRank(0, 100);
    const dust = sizeForRank(99, 100);
    expect(biggest.tier).toBe(2);
    expect(dust.tier).toBe(0);
    expect(biggest.scale).toBeGreaterThan(dust.scale);
  });
});

describe("walking", () => {
  it("lets the walker through every gate and slides along walls", () => {
    for (const plot of PLOTS) {
      const pose = gatePose(plot);
      let { x, z } = pose;
      for (let i = 0; i < 100; i++) ({ x, z } = step(x, z, plot.side * 0.2, 0.05));
      expect(Math.abs(x)).toBeGreaterThan(20);
      expect(isWalkable(x, z)).toBe(true);
    }
  });
  it("shows at most one section of a big cemetery inside the plot", () => {
    const placed = placeGraves(plotById("yours"), mockCemetery("big", 500), 0);
    expect(placed).toHaveLength(GRAVES_PER_SECTION);
    for (const p of placed) expect(isWalkable(p.x, p.z)).toBe(true);
  });
});
