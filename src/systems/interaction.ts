import * as THREE from "three";

export interface PickedEntity {
  kind: "sun" | "pagoda";
  id: number;
  slotIndex?: number;
  title: string;
  subtitle: string;
  description: string;
  worldPosition: THREE.Vector3;
}

export interface InteractionCallbacks {
  onHover: (entity: PickedEntity | null, screenX: number, screenY: number) => void;
  onSelectSun: (sunId: number, slotIndex: number, entity: PickedEntity) => void;
  onSelectPagoda: (entity: PickedEntity) => void;
}

export class WorldInteractor {
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly scratchPos = new THREE.Vector3();
  private readonly domElement: HTMLElement;
  private readonly camera: THREE.Camera;
  private readonly pickables: THREE.Object3D[];
  private readonly callbacks: InteractionCallbacks;

  private pointerDownX = 0;
  private pointerDownY = 0;
  private isPointerDown = false;
  private readonly dragThresholdSq = 36; // 6px drag tolerance so orbiting never triggers clicks

  constructor(
    domElement: HTMLElement,
    camera: THREE.Camera,
    pickables: THREE.Object3D[],
    callbacks: InteractionCallbacks,
  ) {
    this.domElement = domElement;
    this.camera = camera;
    this.pickables = pickables;
    this.callbacks = callbacks;

    // Only test explicit pick proxies on layer 1 (zero traversal of foliage/mountains/ocean!)
    this.raycaster.layers.set(1);

    this.domElement.addEventListener("pointermove", this.handlePointerMove);
    this.domElement.addEventListener("pointerdown", this.handlePointerDown);
    this.domElement.addEventListener("pointerup", this.handlePointerUp);
    this.domElement.addEventListener("pointerleave", this.handlePointerLeave);
  }

  private setPointerFromEvent(event: PointerEvent): void {
    const rect = this.domElement.getBoundingClientRect();
    this.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
  }

  private pickUnderPointer(event: PointerEvent): PickedEntity | null {
    this.setPointerFromEvent(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (hits.length === 0) return null;

    const obj = hits[0].object;
    const data = obj.userData as {
      kind?: "sun" | "pagoda";
      id?: number;
      sunId?: number;
      slotIndex?: number;
      title?: string;
      subtitle?: string;
      description?: string;
      inspectTarget?: THREE.Object3D;
    };

    if (!data.kind) return null;
    const worldSource = data.inspectTarget ?? obj;
    worldSource.getWorldPosition(this.scratchPos);

    return {
      kind: data.kind,
      id: data.kind === "sun" ? (data.sunId ?? 0) : (data.id ?? 0),
      slotIndex: data.slotIndex,
      title: data.title ?? "",
      subtitle: data.subtitle ?? "",
      description: data.description ?? "",
      worldPosition: this.scratchPos.clone(),
    };
  }

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (this.isPointerDown) {
      this.callbacks.onHover(null, event.clientX, event.clientY);
      return;
    }
    const entity = this.pickUnderPointer(event);
    this.domElement.style.cursor = entity ? "pointer" : "grab";
    this.callbacks.onHover(entity, event.clientX, event.clientY);
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    this.isPointerDown = true;
    this.pointerDownX = event.clientX;
    this.pointerDownY = event.clientY;
    this.domElement.style.cursor = "grabbing";
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    const wasDown = this.isPointerDown;
    this.isPointerDown = false;
    this.domElement.style.cursor = "grab";
    if (!wasDown) return;

    const dx = event.clientX - this.pointerDownX;
    const dy = event.clientY - this.pointerDownY;
    if (dx * dx + dy * dy > this.dragThresholdSq) {
      return; // User orbited or panned — do not misfire a click
    }

    const entity = this.pickUnderPointer(event);
    if (!entity) return;

    if (entity.kind === "sun") {
      this.callbacks.onSelectSun(entity.id, entity.slotIndex ?? 0, entity);
    } else if (entity.kind === "pagoda") {
      this.callbacks.onSelectPagoda(entity);
    }
  };

  private readonly handlePointerLeave = (): void => {
    this.isPointerDown = false;
    this.callbacks.onHover(null, 0, 0);
  };

  public dispose(): void {
    this.domElement.removeEventListener("pointermove", this.handlePointerMove);
    this.domElement.removeEventListener("pointerdown", this.handlePointerDown);
    this.domElement.removeEventListener("pointerup", this.handlePointerUp);
    this.domElement.removeEventListener("pointerleave", this.handlePointerLeave);
  }
}
