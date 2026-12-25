import {
  type AtmosphereId,
  type AtmosphereLiveState,
  copyAtmosphereLiveState,
  createAtmosphereLiveState,
  lerpAtmosphereLiveState,
} from "../config/atmospheres";

export type WorldEventListener = {
  onAtmosphereChange?: (id: AtmosphereId) => void;
  onSolarAscent?: (activeSunId: number, slotIndex: number) => void;
};

function easeInOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class WorldStateManager {
  public targetAtmosphere: AtmosphereId = "dawn";
  public readonly atmosphere: AtmosphereLiveState;

  private readonly fromState: AtmosphereLiveState;
  private readonly toState: AtmosphereLiveState;
  private readonly paletteCache: Record<AtmosphereId, AtmosphereLiveState>;
  private transitionProgress = 1;
  private readonly transitionDuration = 1.65;

  public activeSunId = 0;
  public readonly perchedSunIds: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  public arcProgress = 0.38;
  public ascentPulse = 0;
  public lastLaunchedSlot = 0;
  private nextSlotCursor = 0;

  public autoOrbit = true;
  public orbitSpeed = 0.42;
  public flightSpeed = 1.0;
  public bloomMultiplier = 1.0;
  public showOrbitArc = true;
  public zenMode = false;

  private readonly listeners = new Set<WorldEventListener>();

  constructor(initialAtmosphere: AtmosphereId = "dawn") {
    this.targetAtmosphere = initialAtmosphere;
    this.paletteCache = {
      dawn: createAtmosphereLiveState("dawn"),
      eclipse: createAtmosphereLiveState("eclipse"),
      starry: createAtmosphereLiveState("starry"),
    };
    this.atmosphere = createAtmosphereLiveState(initialAtmosphere);
    this.fromState = createAtmosphereLiveState(initialAtmosphere);
    this.toState = createAtmosphereLiveState(initialAtmosphere);
  }

  public subscribe(listener: WorldEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setAtmosphere(id: AtmosphereId): void {
    if (this.targetAtmosphere === id && this.transitionProgress >= 1) {
      return;
    }
    this.targetAtmosphere = id;
    copyAtmosphereLiveState(this.fromState, this.atmosphere);
    copyAtmosphereLiveState(this.toState, this.paletteCache[id]);
    this.transitionProgress = 0;
    for (const l of this.listeners) {
      l.onAtmosphereChange?.(id);
    }
  }

  public triggerSolarAscent(preferredSunId?: number): number {
    let slotIndex = -1;

    if (preferredSunId !== undefined) {
      if (preferredSunId === this.activeSunId) {
        // Re-ignite the currently flying sun from the eastern horizon
        this.arcProgress = 0.06;
        this.ascentPulse = 1.0;
        for (const l of this.listeners) {
          l.onSolarAscent?.(this.activeSunId, this.lastLaunchedSlot);
        }
        return this.lastLaunchedSlot;
      }
      slotIndex = this.perchedSunIds.indexOf(preferredSunId);
    }

    if (slotIndex < 0) {
      slotIndex = this.nextSlotCursor % this.perchedSunIds.length;
      this.nextSlotCursor = (this.nextSlotCursor + 1) % this.perchedSunIds.length;
    }

    const previousActive = this.activeSunId;
    const nextActive = this.perchedSunIds[slotIndex];

    this.perchedSunIds[slotIndex] = previousActive;
    this.activeSunId = nextActive;
    this.arcProgress = 0.06;
    this.ascentPulse = 1.0;
    this.lastLaunchedSlot = slotIndex;

    for (const l of this.listeners) {
      l.onSolarAscent?.(this.activeSunId, slotIndex);
    }
    return slotIndex;
  }

  public update(rawDelta: number): void {
    const dt = Math.min(Math.max(rawDelta, 0), 0.1);

    // Smooth atmosphere interpolation
    if (this.transitionProgress < 1) {
      this.transitionProgress = Math.min(1, this.transitionProgress + dt / this.transitionDuration);
      lerpAtmosphereLiveState(
        this.atmosphere,
        this.fromState,
        this.toState,
        easeInOutCubic(this.transitionProgress),
      );
    }

    // Decay ascent pulse smoothly
    if (this.ascentPulse > 0) {
      this.ascentPulse = Math.max(0, this.ascentPulse - dt * 0.65);
    }

    // Advance Golden Crow along the celestial sky arc (~32 seconds per full crossing at 1x)
    const arcStep = dt * 0.031 * this.flightSpeed;
    this.arcProgress += arcStep;
    if (this.arcProgress >= 1.0) {
      this.triggerSolarAscent();
    }
  }
}
