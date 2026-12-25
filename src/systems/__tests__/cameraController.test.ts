import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CameraDirector } from "../cameraController";

function createFakeControls() {
  let listeners: Record<string, (() => void)[]> = {};
  return {
    target: new THREE.Vector3(0, 10, 0),
    autoRotate: false,
    autoRotateSpeed: 0,
    enableDamping: true,
    dampingFactor: 0.06,
    minDistance: 8,
    maxDistance: 85,
    minPolarAngle: 0.15,
    maxPolarAngle: Math.PI * 0.48,
    addEventListener(type: string, cb: () => void) {
      listeners[type] = listeners[type] ?? [];
      listeners[type].push(cb);
    },
    removeEventListener(type: string, cb: () => void) {
      listeners[type] = (listeners[type] ?? []).filter((f) => f !== cb);
    },
    trigger(type: string) {
      for (const cb of listeners[type] ?? []) cb();
    },
    update() {},
    dispose() {},
  };
}

describe("CameraDirector", () => {
  it("glides smoothly toward a selected preset and reaches its destination", () => {
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 400);
    camera.position.set(0, 14.5, 42);
    const controls = createFakeControls();
    const director = new CameraDirector(camera, controls as never);

    director.selectPreset("shrines");
    expect(director.activePreset).toBe("shrines");
    expect(director.isTransitioning).toBe(true);

    const crowPos = new THREE.Vector3(0, 28, 0);
    for (let i = 0; i < 160; i++) {
      director.update(0.03, crowPos, false, 0.4);
    }

    expect(director.isTransitioning).toBe(false);
    expect(camera.position.distanceTo(new THREE.Vector3(13.5, 6.2, 22.0))).toBeLessThan(0.2);
    expect(controls.target.distanceTo(new THREE.Vector3(0, 5.4, 0))).toBeLessThan(0.2);
  });

  it("immediately yields control when the user starts dragging during a glide or follow-crow mode", () => {
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 400);
    camera.position.set(0, 14.5, 42);
    const controls = createFakeControls();
    const director = new CameraDirector(camera, controls as never);

    director.selectPreset("crow");
    expect(director.isFollowingCrow).toBe(true);

    // Simulate user mouse drag/wheel starting on OrbitControls
    controls.trigger("start");

    expect(director.isTransitioning).toBe(false);
    expect(director.isFollowingCrow).toBe(false);
    expect(director.activePreset).toBeNull();
  });

  it("tracks the soaring Golden Crow position when in crow follow preset", () => {
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 400);
    camera.position.set(0, 14.5, 42);
    const controls = createFakeControls();
    const director = new CameraDirector(camera, controls as never);

    director.selectPreset("crow");
    const crowPos = new THREE.Vector3(12, 26, -3);
    for (let i = 0; i < 100; i++) {
      director.update(0.04, crowPos, false, 0.4);
    }

    expect(controls.target.distanceTo(crowPos)).toBeLessThan(0.6);
  });
});
