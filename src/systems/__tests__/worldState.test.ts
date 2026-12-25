import { describe, expect, it } from "vitest";
import { WorldStateManager } from "../worldState";

describe("WorldStateManager", () => {
  it("initializes in dawn with 1 ascending sun and 9 distinct perched suns", () => {
    const state = new WorldStateManager();
    expect(state.targetAtmosphere).toBe("dawn");
    expect(state.activeSunId).toBe(0);
    expect(state.perchedSunIds).toHaveLength(9);
    const allIds = new Set([state.activeSunId, ...state.perchedSunIds]);
    expect(allIds.size).toBe(10);
    expect(state.atmosphere.eclipseFactor).toBeCloseTo(0, 5);
  });

  it("smoothly blends atmospheres and survives rapid mid-transition switching without NaN or snapping", () => {
    const state = new WorldStateManager();
    state.setAtmosphere("eclipse");
    for (let i = 0; i < 16; i++) state.update(0.05); // 0.8s halfway into ~1.65s transition
    const midEclipse = state.atmosphere.eclipseFactor;
    expect(midEclipse).toBeGreaterThan(0.25);
    expect(midEclipse).toBeLessThan(0.85);

    // Switch mid-flight to starry: must blend cleanly from current value without jumping to 0 or 1
    state.setAtmosphere("starry");
    state.update(0.016);
    expect(Number.isNaN(state.atmosphere.eclipseFactor)).toBe(false);
    expect(state.atmosphere.eclipseFactor).toBeGreaterThan(midEclipse * 0.8);

    // Finish full transition
    for (let i = 0; i < 120; i++) state.update(0.05);
    expect(state.atmosphere.eclipseFactor).toBeCloseTo(0, 3);
    expect(state.atmosphere.starIntensity).toBeCloseTo(1, 3);
  });

  it("launches a specific perched sun and conserves all 10 unique sun IDs even under rapid re-triggers", () => {
    const state = new WorldStateManager();

    // Launch sun #4 specifically
    const launchedSlot = state.triggerSolarAscent(4);
    expect(launchedSlot).toBeGreaterThanOrEqual(0);
    expect(state.activeSunId).toBe(4);
    expect(state.ascentPulse).toBeCloseTo(1, 3);
    expect(state.arcProgress).toBeCloseTo(0.06, 3);

    // Conservation check
    let allIds = new Set([state.activeSunId, ...state.perchedSunIds]);
    expect(allIds.size).toBe(10);
    expect(state.perchedSunIds).toContain(0);

    // Rapidly trigger next ascent 15 times in a row
    for (let i = 0; i < 15; i++) {
      state.triggerSolarAscent();
      state.update(0.02);
      allIds = new Set([state.activeSunId, ...state.perchedSunIds]);
      expect(allIds.size).toBe(10);
      expect(state.perchedSunIds).toHaveLength(9);
      expect(state.perchedSunIds).not.toContain(state.activeSunId);
    }
  });

  it("cycles automatically to the next sun when the ascending sun completes its sky arc", () => {
    const state = new WorldStateManager();
    const initialActive = state.activeSunId;
    // Advance until arc finishes (> 1.0)
    for (let i = 0; i < 500; i++) {
      state.update(0.1);
    }
    expect(state.activeSunId).not.toBe(initialActive);
    const allIds = new Set([state.activeSunId, ...state.perchedSunIds]);
    expect(allIds.size).toBe(10);
  });
});
