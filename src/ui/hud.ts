import { ATMOSPHERE_ORDER, ATMOSPHERES, type AtmosphereId } from "../config/atmospheres";
import { CAMERA_PRESETS, SUN_LORE, type CameraPresetId } from "../config/suns";
import type { PickedEntity } from "../systems/interaction";
import type { WorldStateManager } from "../systems/worldState";

export interface HudActions {
  onSelectAtmosphere: (id: AtmosphereId) => void;
  onSelectCameraPreset: (id: CameraPresetId) => void;
  onTriggerSolarAscent: () => void;
  onToggleAudio: () => boolean;
  onToggleAutoOrbit: () => boolean;
  onUpdateSettings: (partial: {
    orbitSpeed?: number;
    flightSpeed?: number;
    bloomMultiplier?: number;
    showOrbitArc?: boolean;
  }) => void;
  onToggleFullscreen: () => void;
}

export interface HudHandle {
  syncAtmosphere: (id: AtmosphereId) => void;
  syncActiveSun: (sunId: number) => void;
  syncCameraPreset: (id: CameraPresetId | null) => void;
  syncAutoOrbit: (enabled: boolean) => void;
  showLore: (kicker: string, title: string, desc: string) => void;
  hideLore: () => void;
  setHoverTooltip: (entity: PickedEntity | null, x: number, y: number) => void;
  pulseAscentButton: () => void;
  dispose: () => void;
}

export function createMythicHud(
  container: HTMLElement,
  state: WorldStateManager,
  actions: HudActions,
): HudHandle {
  const layer = document.createElement("div");
  layer.className = "hud-layer";

  const initialAtmo = ATMOSPHERES[state.targetAtmosphere];
  const initialSun = SUN_LORE[state.activeSunId] ?? SUN_LORE[0];

  layer.innerHTML = `
    <button class="icon-btn zen-restore-btn" id="zen-restore-btn" title="Hiện lại giao diện (H)" aria-label="Hiện giao diện">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"></path>
        <circle cx="12" cy="12" r="3"></circle>
      </svg>
    </button>

    <div class="hud-top-row hud-chrome">
      <div class="brand-crest">
        <div class="brand-header">
          <div class="brand-sun-glyph" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
              <circle cx="12" cy="12" r="4"></circle>
              <path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"></path>
            </svg>
          </div>
          <div>
            <div class="brand-title-line">
              <span class="brand-title">FUSANG</span>
              <span class="chop-seal">扶桑</span>
            </div>
            <div class="brand-subtitle">THE TEN SUNS · PHÙ TANG THẬP NHẬT</div>
          </div>
        </div>

        <div class="lore-card is-hidden" id="lore-card">
          <div class="lore-card-top">
            <span class="lore-kicker" id="lore-kicker">THẬP NHẬT</span>
            <button class="lore-close" id="lore-close" aria-label="Đóng ghi chú">&times;</button>
          </div>
          <div class="lore-title" id="lore-title"></div>
          <p class="lore-desc" id="lore-desc"></p>
        </div>
      </div>

      <div class="utility-bar">
        <button class="icon-btn" id="btn-audio" title="Âm thanh không gian (M)" aria-label="Bật tắt âm thanh">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
            <line x1="23" y1="9" x2="17" y2="15"></line>
            <line x1="17" y1="9" x2="23" y2="15"></line>
          </svg>
        </button>

        <button class="icon-btn is-active" id="btn-orbit" title="Tự động xoay quỹ đạo" aria-label="Tự động xoay">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M21 12a9 9 0 1 1-2.64-6.36"></path>
            <polyline points="21 3 21 9 15 9"></polyline>
          </svg>
        </button>

        <button class="icon-btn" id="btn-tune" title="Tinh chỉnh hiệu ứng" aria-label="Tinh chỉnh hiệu ứng">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <line x1="4" y1="21" x2="4" y2="14"></line>
            <line x1="4" y1="10" x2="4" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12" y2="3"></line>
            <line x1="20" y1="21" x2="20" y2="16"></line>
            <line x1="20" y1="12" x2="20" y2="3"></line>
            <line x1="1" y1="14" x2="7" y2="14"></line>
            <line x1="9" y1="8" x2="15" y2="8"></line>
            <line x1="17" y1="16" x2="23" y2="16"></line>
          </svg>
        </button>

        <button class="icon-btn" id="btn-zen" title="Ẩn giao diện (H)" aria-label="Ẩn giao diện">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path>
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"></path>
            <line x1="1" y1="1" x2="23" y2="23"></line>
          </svg>
        </button>

        <button class="icon-btn" id="btn-fullscreen" title="Toàn màn hình (F)" aria-label="Toàn màn hình">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <polyline points="15 3 21 3 21 9"></polyline>
            <polyline points="9 21 3 21 3 15"></polyline>
            <line x1="21" y1="3" x2="14" y2="10"></line>
            <line x1="3" y1="21" x2="10" y2="14"></line>
          </svg>
        </button>

        <div class="tune-drawer is-hidden" id="tune-drawer">
          <div class="tune-header">Tinh Chỉnh Thế Giới</div>
          <label class="tune-row">
            <span class="tune-label"><span>Tốc độ xoay camera</span><span id="val-orbit">0.4x</span></span>
            <input id="range-orbit" type="range" min="0" max="1.6" step="0.05" value="${state.orbitSpeed}" />
          </label>
          <label class="tune-row">
            <span class="tune-label"><span>Tốc độ bay Kim Ô</span><span id="val-flight">1.0x</span></span>
            <input id="range-flight" type="range" min="0.2" max="2.8" step="0.1" value="${state.flightSpeed}" />
          </label>
          <label class="tune-row">
            <span class="tune-label"><span>Hào quang (Bloom)</span><span id="val-bloom">1.0x</span></span>
            <input id="range-bloom" type="range" min="0.3" max="1.7" step="0.05" value="${state.bloomMultiplier}" />
          </label>
          <label class="tune-check">
            <span>Hiện vòng quỹ đạo mặt trời</span>
            <input id="check-arc" type="checkbox" ${state.showOrbitArc ? "checked" : ""} />
          </label>
          <div class="tune-hint">
            Kéo chuột để xoay · Cuộn để phóng gần · Nhấn vào Mặt Trời trên cành để phóng · Nhấn Đình bay để soi cận cảnh.<br />
            Phím tắt: <strong>1 / 2 / 3</strong> đổi ánh sáng · <strong>Space</strong> Solar Ascent · <strong>H</strong> ẩn HUD.
          </div>
        </div>
      </div>
    </div>

    <div class="hud-bottom-row hud-chrome">
      <div class="atmosphere-control" id="atmo-control">
        <div class="atmo-menu is-hidden" id="atmo-menu">
          ${ATMOSPHERE_ORDER.map((id) => {
            const a = ATMOSPHERES[id];
            return `
              <button class="atmo-option ${id === state.targetAtmosphere ? "is-active" : ""}" data-atmo="${id}">
                <span class="atmo-swatch" style="background:${a.swatchColor}; color:${a.swatchColor}"></span>
                <span>
                  <div class="atmo-option-name">${a.nameEn}</div>
                  <div class="atmo-option-sub">${a.nameVi}</div>
                </span>
              </button>
            `;
          }).join("")}
        </div>
        <button class="atmo-trigger" id="atmo-trigger" aria-expanded="false">
          <span class="atmo-trigger-left">
            <span class="atmo-swatch" id="atmo-current-swatch" style="background:${initialAtmo.swatchColor}; color:${initialAtmo.swatchColor}"></span>
            <span>
              <div class="atmo-trigger-kicker" id="atmo-current-vi">${initialAtmo.nameVi}</div>
              <div class="atmo-trigger-label" id="atmo-current-en">${initialAtmo.nameEn}</div>
            </span>
          </span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="18 15 12 9 6 15"></polyline>
          </svg>
        </button>
      </div>

      <div class="camera-dock">
        <div class="camera-diamonds" id="camera-diamonds">
          ${CAMERA_PRESETS.map(
            (p, idx) => `
              <button
                class="cam-node ${idx === 0 ? "is-active" : ""}"
                data-preset="${p.id}"
                title="${p.nameVi} (${p.nameEn})"
                aria-label="${p.nameVi}"
              ></button>
            `,
          ).join("")}
        </div>
        <div class="camera-caption" id="camera-caption">${CAMERA_PRESETS[0].nameVi}</div>
      </div>

      <div class="ascent-dock">
        <div class="active-sun-badge">Kim Ô đang bay: <strong id="active-sun-name">${initialSun.nameVi}</strong></div>
        <button class="ascent-btn" id="btn-solar-ascent" title="Phóng Mặt Trời tiếp theo (Space)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"></path>
          </svg>
          <span>Solar Ascent</span>
        </button>
      </div>
    </div>

    <div class="hover-tooltip is-hidden" id="hover-tooltip">
      <span id="hover-title"></span>
      <span class="hover-tooltip-sub" id="hover-sub"></span>
    </div>
  `;

  container.appendChild(layer);

  // Element references
  const atmoMenu = layer.querySelector<HTMLDivElement>("#atmo-menu")!;
  const atmoTrigger = layer.querySelector<HTMLButtonElement>("#atmo-trigger")!;
  const atmoSwatch = layer.querySelector<HTMLSpanElement>("#atmo-current-swatch")!;
  const atmoEn = layer.querySelector<HTMLDivElement>("#atmo-current-en")!;
  const atmoVi = layer.querySelector<HTMLDivElement>("#atmo-current-vi")!;
  const atmoButtons = Array.from(layer.querySelectorAll<HTMLButtonElement>(".atmo-option"));

  const camButtons = Array.from(layer.querySelectorAll<HTMLButtonElement>(".cam-node"));
  const camCaption = layer.querySelector<HTMLDivElement>("#camera-caption")!;

  const ascentBtn = layer.querySelector<HTMLButtonElement>("#btn-solar-ascent")!;
  const activeSunName = layer.querySelector<HTMLElement>("#active-sun-name")!;

  const btnAudio = layer.querySelector<HTMLButtonElement>("#btn-audio")!;
  const btnOrbit = layer.querySelector<HTMLButtonElement>("#btn-orbit")!;
  const btnTune = layer.querySelector<HTMLButtonElement>("#btn-tune")!;
  const btnZen = layer.querySelector<HTMLButtonElement>("#btn-zen")!;
  const btnZenRestore = layer.querySelector<HTMLButtonElement>("#zen-restore-btn")!;
  const btnFullscreen = layer.querySelector<HTMLButtonElement>("#btn-fullscreen")!;
  const tuneDrawer = layer.querySelector<HTMLDivElement>("#tune-drawer")!;

  const rangeOrbit = layer.querySelector<HTMLInputElement>("#range-orbit")!;
  const rangeFlight = layer.querySelector<HTMLInputElement>("#range-flight")!;
  const rangeBloom = layer.querySelector<HTMLInputElement>("#range-bloom")!;
  const checkArc = layer.querySelector<HTMLInputElement>("#check-arc")!;
  const valOrbit = layer.querySelector<HTMLSpanElement>("#val-orbit")!;
  const valFlight = layer.querySelector<HTMLSpanElement>("#val-flight")!;
  const valBloom = layer.querySelector<HTMLSpanElement>("#val-bloom")!;

  const loreCard = layer.querySelector<HTMLDivElement>("#lore-card")!;
  const loreKicker = layer.querySelector<HTMLSpanElement>("#lore-kicker")!;
  const loreTitle = layer.querySelector<HTMLDivElement>("#lore-title")!;
  const loreDesc = layer.querySelector<HTMLParagraphElement>("#lore-desc")!;
  const loreClose = layer.querySelector<HTMLButtonElement>("#lore-close")!;

  const hoverTooltip = layer.querySelector<HTMLDivElement>("#hover-tooltip")!;
  const hoverTitle = layer.querySelector<HTMLSpanElement>("#hover-title")!;
  const hoverSub = layer.querySelector<HTMLSpanElement>("#hover-sub")!;

  const setAudioIcon = (on: boolean) => {
    btnAudio.classList.toggle("is-active", on);
    btnAudio.innerHTML = on
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
        </svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
          <line x1="23" y1="9" x2="17" y2="15"></line>
          <line x1="17" y1="9" x2="23" y2="15"></line>
        </svg>`;
  };

  // Wire controls
  atmoTrigger.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = atmoMenu.classList.toggle("is-hidden");
    atmoTrigger.setAttribute("aria-expanded", String(!open));
  });

  for (const btn of atmoButtons) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.atmo as AtmosphereId;
      actions.onSelectAtmosphere(id);
      atmoMenu.classList.add("is-hidden");
      atmoTrigger.setAttribute("aria-expanded", "false");
    });
  }

  for (const btn of camButtons) {
    btn.addEventListener("click", () => {
      const id = btn.dataset.preset as CameraPresetId;
      actions.onSelectCameraPreset(id);
    });
  }

  ascentBtn.addEventListener("click", () => {
    actions.onTriggerSolarAscent();
  });

  btnAudio.addEventListener("click", () => {
    setAudioIcon(actions.onToggleAudio());
  });

  btnOrbit.addEventListener("click", () => {
    const enabled = actions.onToggleAutoOrbit();
    btnOrbit.classList.toggle("is-active", enabled);
  });

  btnTune.addEventListener("click", (e) => {
    e.stopPropagation();
    const hidden = tuneDrawer.classList.toggle("is-hidden");
    btnTune.classList.toggle("is-active", !hidden);
  });

  const toggleZen = () => {
    state.zenMode = !state.zenMode;
    layer.classList.toggle("is-zen", state.zenMode);
  };
  btnZen.addEventListener("click", toggleZen);
  btnZenRestore.addEventListener("click", toggleZen);

  btnFullscreen.addEventListener("click", () => {
    actions.onToggleFullscreen();
  });

  loreClose.addEventListener("click", () => {
    loreCard.classList.add("is-hidden");
  });

  rangeOrbit.addEventListener("input", () => {
    const v = parseFloat(rangeOrbit.value);
    valOrbit.textContent = `${v.toFixed(1)}x`;
    actions.onUpdateSettings({ orbitSpeed: v });
  });

  rangeFlight.addEventListener("input", () => {
    const v = parseFloat(rangeFlight.value);
    valFlight.textContent = `${v.toFixed(1)}x`;
    actions.onUpdateSettings({ flightSpeed: v });
  });

  rangeBloom.addEventListener("input", () => {
    const v = parseFloat(rangeBloom.value);
    valBloom.textContent = `${v.toFixed(2)}x`;
    actions.onUpdateSettings({ bloomMultiplier: v });
  });

  checkArc.addEventListener("change", () => {
    actions.onUpdateSettings({ showOrbitArc: checkArc.checked });
  });

  // Close popovers when clicking outside
  const onDocClick = (e: MouseEvent) => {
    const target = e.target as Node;
    if (!atmoMenu.contains(target) && !atmoTrigger.contains(target)) {
      atmoMenu.classList.add("is-hidden");
      atmoTrigger.setAttribute("aria-expanded", "false");
    }
    if (!tuneDrawer.contains(target) && !btnTune.contains(target)) {
      tuneDrawer.classList.add("is-hidden");
      btnTune.classList.remove("is-active");
    }
  };
  document.addEventListener("click", onDocClick);

  // Keyboard shortcuts
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === "Digit1") actions.onSelectAtmosphere("dawn");
    else if (e.code === "Digit2") actions.onSelectAtmosphere("eclipse");
    else if (e.code === "Digit3") actions.onSelectAtmosphere("starry");
    else if (e.code === "Space") {
      e.preventDefault();
      actions.onTriggerSolarAscent();
    } else if (e.code === "KeyH") {
      toggleZen();
    } else if (e.code === "KeyM") {
      setAudioIcon(actions.onToggleAudio());
    } else if (e.code === "KeyF") {
      actions.onToggleFullscreen();
    } else if (e.code === "KeyR") {
      actions.onSelectCameraPreset("overview");
    }
  };
  window.addEventListener("keydown", onKeyDown);

  return {
    syncAtmosphere(id) {
      const a = ATMOSPHERES[id];
      atmoSwatch.style.background = a.swatchColor;
      atmoSwatch.style.color = a.swatchColor;
      atmoEn.textContent = a.nameEn;
      atmoVi.textContent = a.nameVi;
      for (const btn of atmoButtons) {
        btn.classList.toggle("is-active", btn.dataset.atmo === id);
      }
    },
    syncActiveSun(sunId) {
      const lore = SUN_LORE[sunId] ?? SUN_LORE[0];
      activeSunName.textContent = `${lore.nameVi} · ${lore.titleCn}`;
    },
    syncCameraPreset(id) {
      for (const btn of camButtons) {
        btn.classList.toggle("is-active", btn.dataset.preset === id);
      }
      if (!id) {
        camCaption.textContent = "Góc nhìn tự do · Free Orbit";
        return;
      }
      const cfg = CAMERA_PRESETS.find((p) => p.id === id);
      if (cfg) camCaption.textContent = `${cfg.nameVi} · ${cfg.nameEn}`;
    },
    syncAutoOrbit(enabled) {
      btnOrbit.classList.toggle("is-active", enabled);
    },
    showLore(kicker, title, desc) {
      loreKicker.textContent = kicker;
      loreTitle.textContent = title;
      loreDesc.textContent = desc;
      loreCard.classList.remove("is-hidden");
    },
    hideLore() {
      loreCard.classList.add("is-hidden");
    },
    setHoverTooltip(entity, x, y) {
      if (!entity) {
        hoverTooltip.classList.add("is-hidden");
        return;
      }
      hoverTitle.textContent = entity.title;
      hoverSub.textContent = entity.subtitle;
      hoverTooltip.style.left = `${x}px`;
      hoverTooltip.style.top = `${y}px`;
      hoverTooltip.classList.remove("is-hidden");
    },
    pulseAscentButton() {
      ascentBtn.classList.remove("is-pulsing");
      void ascentBtn.offsetWidth;
      ascentBtn.classList.add("is-pulsing");
    },
    dispose() {
      document.removeEventListener("click", onDocClick);
      window.removeEventListener("keydown", onKeyDown);
      layer.remove();
    },
  };
}
