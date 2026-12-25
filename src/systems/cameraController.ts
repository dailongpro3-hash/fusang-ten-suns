import * as THREE from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CAMERA_PRESETS, type CameraPresetId } from "../config/suns";

export class CameraDirector {
  public activePreset: CameraPresetId | null = "overview";
  public isTransitioning = false;
  public isFollowingCrow = false;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly goalPos = new THREE.Vector3();
  private readonly goalTarget = new THREE.Vector3();
  private readonly crowOffset = new THREE.Vector3();
  private readonly onPresetChanged?: (preset: CameraPresetId | null) => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    controls: OrbitControls,
    onPresetChanged?: (preset: CameraPresetId | null) => void,
  ) {
    this.camera = camera;
    this.controls = controls;
    this.onPresetChanged = onPresetChanged;

    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.minDistance = 8.5;
    this.controls.maxDistance = 78;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.485;

    const overview = CAMERA_PRESETS[0];
    this.camera.position.set(...overview.position);
    this.controls.target.set(...overview.target);
    this.goalPos.copy(this.camera.position);
    this.goalTarget.copy(this.controls.target);

    // Yield immediately whenever the user grabs, orbits, pans, or zooms
    this.controls.addEventListener("start", this.handleUserInteractionStart);
  }

  private readonly handleUserInteractionStart = (): void => {
    const hadPreset = this.activePreset !== null || this.isTransitioning || this.isFollowingCrow;
    this.isTransitioning = false;
    this.isFollowingCrow = false;
    this.activePreset = null;
    if (hadPreset) {
      this.onPresetChanged?.(null);
    }
  };

  public selectPreset(id: CameraPresetId): void {
    const preset = CAMERA_PRESETS.find((p) => p.id === id);
    if (!preset) return;

    this.activePreset = id;
    this.isFollowingCrow = Boolean(preset.followCrow);
    this.goalPos.set(...preset.position);
    this.goalTarget.set(...preset.target);
    this.isTransitioning = true;
    this.onPresetChanged?.(id);
  }

  public focusOnWorldPoint(worldPoint: THREE.Vector3, standOffDistance = 10.5): void {
    this.activePreset = null;
    this.isFollowingCrow = false;
    this.goalTarget.copy(worldPoint);
    this.goalTarget.y += 1.4;

    // Approach gracefully from slightly outside & elevated relative to center
    const outward = worldPoint.clone();
    outward.y = 0;
    if (outward.lengthSq() < 0.01) outward.set(0, 0, 1);
    outward.normalize();

    this.goalPos
      .copy(worldPoint)
      .addScaledVector(outward, standOffDistance)
      .add(new THREE.Vector3(0, 3.2, 0));
    this.isTransitioning = true;
    this.onPresetChanged?.(null);
  }

  public update(dt: number, crowPos: THREE.Vector3, autoOrbit: boolean, orbitSpeed: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const damp = 1 - Math.exp(-3.4 * safeDt);

    if (this.isFollowingCrow) {
      // Frame the soaring Golden Crow with the Fusang tree majestically visible behind/below it
      this.crowOffset.set(crowPos.x * 0.25 + 6.5, 4.2, 17.5);
      this.goalPos.copy(crowPos).add(this.crowOffset);
      this.goalTarget.copy(crowPos);

      this.camera.position.lerp(this.goalPos, damp);
      this.controls.target.lerp(this.goalTarget, damp * 1.35);
      this.controls.autoRotate = false;
    } else if (this.isTransitioning) {
      this.camera.position.lerp(this.goalPos, damp);
      this.controls.target.lerp(this.goalTarget, damp);
      this.controls.autoRotate = false;

      if (
        this.camera.position.distanceToSquared(this.goalPos) < 0.025 &&
        this.controls.target.distanceToSquared(this.goalTarget) < 0.025
      ) {
        this.camera.position.copy(this.goalPos);
        this.controls.target.copy(this.goalTarget);
        this.isTransitioning = false;
      }
    } else {
      this.controls.autoRotate = autoOrbit;
      this.controls.autoRotateSpeed = orbitSpeed * 1.45;
    }

    this.controls.update(safeDt);
  }

  public dispose(): void {
    this.controls.removeEventListener("start", this.handleUserInteractionStart);
    this.controls.dispose();
  }
}
