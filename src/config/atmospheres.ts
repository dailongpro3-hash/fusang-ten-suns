import * as THREE from "three";

export type AtmosphereId = "dawn" | "eclipse" | "starry";

export interface AtmospherePalette {
  id: AtmosphereId;
  nameEn: string;
  nameVi: string;
  subtitle: string;
  swatchColor: string;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  skySunGlow: string;
  fogColor: string;
  fogDensity: number;
  oceanDeep: string;
  oceanShallow: string;
  oceanFoam: string;
  oceanHighlight: string;
  mountainNear: string;
  mountainFar: string;
  mountainMist: string;
  mountainRidge: string;
  cloudLight: string;
  cloudShadow: string;
  foliageTint: string;
  foliageWarmth: number;
  sunCore: string;
  sunCorona: string;
  sunOuter: string;
  eclipseFactor: number;
  starIntensity: number;
  keyLightColor: string;
  keyLightIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  coreLightColor: string;
  coreLightIntensity: number;
  rimLightColor: string;
  rimLightIntensity: number;
  lanternEmissive: number;
  bloomStrength: number;
  bloomThreshold: number;
  exposure: number;
}

export const ATMOSPHERE_ORDER: readonly AtmosphereId[] = ["dawn", "eclipse", "starry"];

export const ATMOSPHERES: Record<AtmosphereId, AtmospherePalette> = {
  dawn: {
    id: "dawn",
    nameEn: "Dawn of Tanggu",
    nameVi: "Bình Minh Thang Cốc",
    subtitle: "Ánh vàng bình minh & xoáy biển ngọc bích",
    swatchColor: "#f3b55c",
    skyZenith: "#151a36",
    skyMid: "#533d59",
    skyHorizon: "#df944d",
    skySunGlow: "#ffda8c",
    fogColor: "#54414e",
    fogDensity: 0.0024,
    oceanDeep: "#031522",
    oceanShallow: "#0b4658",
    oceanFoam: "#46d4d8",
    oceanHighlight: "#ffbe61",
    mountainNear: "#131929",
    mountainFar: "#353147",
    mountainMist: "#a8725a",
    mountainRidge: "#f5b566",
    cloudLight: "#ebb67c",
    cloudShadow: "#322940",
    foliageTint: "#f2e6d8",
    foliageWarmth: 0.14,
    sunCore: "#fffbe6",
    sunCorona: "#ffa630",
    sunOuter: "#f55a14",
    eclipseFactor: 0.0,
    starIntensity: 0.12,
    keyLightColor: "#ffdca3",
    keyLightIntensity: 2.85,
    hemiSkyColor: "#7b93c4",
    hemiGroundColor: "#143c47",
    hemiIntensity: 0.85,
    coreLightColor: "#ff902b",
    coreLightIntensity: 185,
    rimLightColor: "#ffb869",
    rimLightIntensity: 1.25,
    lanternEmissive: 1.28,
    bloomStrength: 0.44,
    bloomThreshold: 0.96,
    exposure: 1.04,
  },
  eclipse: {
    id: "eclipse",
    nameEn: "Solar Eclipse Solstice",
    nameVi: "Nhật Thực Chí",
    subtitle: "Thập Nhật hóa đĩa đen vành lửa đỏ thẫm",
    swatchColor: "#e6432e",
    skyZenith: "#0c0207",
    skyMid: "#3c0815",
    skyHorizon: "#a62519",
    skySunGlow: "#ff5c21",
    fogColor: "#26070f",
    fogDensity: 0.0027,
    oceanDeep: "#0b0105",
    oceanShallow: "#360711",
    oceanFoam: "#e84323",
    oceanHighlight: "#ff8c30",
    mountainNear: "#110308",
    mountainFar: "#2c0a14",
    mountainMist: "#6e181d",
    mountainRidge: "#ff5d2e",
    cloudLight: "#9c2820",
    cloudShadow: "#1c040a",
    foliageTint: "#ff8668",
    foliageWarmth: 0.22,
    sunCore: "#030002",
    sunCorona: "#ff9e2b",
    sunOuter: "#ff240d",
    eclipseFactor: 1.0,
    starIntensity: 0.42,
    keyLightColor: "#ff693d",
    keyLightIntensity: 2.25,
    hemiSkyColor: "#701928",
    hemiGroundColor: "#210508",
    hemiIntensity: 0.65,
    coreLightColor: "#ff3e14",
    coreLightIntensity: 240,
    rimLightColor: "#ff3d21",
    rimLightIntensity: 1.65,
    lanternEmissive: 1.48,
    bloomStrength: 0.54,
    bloomThreshold: 0.9,
    exposure: 1.0,
  },
  starry: {
    id: "starry",
    nameEn: "Mythic Starry Tide",
    nameVi: "Triều Sao Huyền Thoại",
    subtitle: "Đêm tinh tú & sóng xoáy phát quang xanh lam",
    swatchColor: "#58d4ff",
    skyZenith: "#020612",
    skyMid: "#071733",
    skyHorizon: "#133a61",
    skySunGlow: "#6cd8ff",
    fogColor: "#081a30",
    fogDensity: 0.0024,
    oceanDeep: "#010814",
    oceanShallow: "#062545",
    oceanFoam: "#4fdcff",
    oceanHighlight: "#99eeff",
    mountainNear: "#050d1c",
    mountainFar: "#0c203d",
    mountainMist: "#164066",
    mountainRidge: "#61cdff",
    cloudLight: "#275882",
    cloudShadow: "#050f21",
    foliageTint: "#99c8e3",
    foliageWarmth: 0.16,
    sunCore: "#fff6d6",
    sunCorona: "#ffae3d",
    sunOuter: "#5cd3ff",
    eclipseFactor: 0.0,
    starIntensity: 1.0,
    keyLightColor: "#85c7ff",
    keyLightIntensity: 1.75,
    hemiSkyColor: "#214e87",
    hemiGroundColor: "#061b2e",
    hemiIntensity: 0.78,
    coreLightColor: "#ffb454",
    coreLightIntensity: 215,
    rimLightColor: "#5cd1ff",
    rimLightIntensity: 1.45,
    lanternEmissive: 1.55,
    bloomStrength: 0.5,
    bloomThreshold: 0.92,
    exposure: 1.04,
  },
};

export interface AtmosphereLiveState {
  skyZenith: THREE.Color;
  skyMid: THREE.Color;
  skyHorizon: THREE.Color;
  skySunGlow: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  oceanDeep: THREE.Color;
  oceanShallow: THREE.Color;
  oceanFoam: THREE.Color;
  oceanHighlight: THREE.Color;
  mountainNear: THREE.Color;
  mountainFar: THREE.Color;
  mountainMist: THREE.Color;
  mountainRidge: THREE.Color;
  cloudLight: THREE.Color;
  cloudShadow: THREE.Color;
  foliageTint: THREE.Color;
  foliageWarmth: number;
  sunCore: THREE.Color;
  sunCorona: THREE.Color;
  sunOuter: THREE.Color;
  eclipseFactor: number;
  starIntensity: number;
  keyLightColor: THREE.Color;
  keyLightIntensity: number;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  coreLightColor: THREE.Color;
  coreLightIntensity: number;
  rimLightColor: THREE.Color;
  rimLightIntensity: number;
  lanternEmissive: number;
  bloomStrength: number;
  bloomThreshold: number;
  exposure: number;
}

export function createAtmosphereLiveState(id: AtmosphereId): AtmosphereLiveState {
  const p = ATMOSPHERES[id];
  return {
    skyZenith: new THREE.Color(p.skyZenith),
    skyMid: new THREE.Color(p.skyMid),
    skyHorizon: new THREE.Color(p.skyHorizon),
    skySunGlow: new THREE.Color(p.skySunGlow),
    fogColor: new THREE.Color(p.fogColor),
    fogDensity: p.fogDensity,
    oceanDeep: new THREE.Color(p.oceanDeep),
    oceanShallow: new THREE.Color(p.oceanShallow),
    oceanFoam: new THREE.Color(p.oceanFoam),
    oceanHighlight: new THREE.Color(p.oceanHighlight),
    mountainNear: new THREE.Color(p.mountainNear),
    mountainFar: new THREE.Color(p.mountainFar),
    mountainMist: new THREE.Color(p.mountainMist),
    mountainRidge: new THREE.Color(p.mountainRidge),
    cloudLight: new THREE.Color(p.cloudLight),
    cloudShadow: new THREE.Color(p.cloudShadow),
    foliageTint: new THREE.Color(p.foliageTint),
    foliageWarmth: p.foliageWarmth,
    sunCore: new THREE.Color(p.sunCore),
    sunCorona: new THREE.Color(p.sunCorona),
    sunOuter: new THREE.Color(p.sunOuter),
    eclipseFactor: p.eclipseFactor,
    starIntensity: p.starIntensity,
    keyLightColor: new THREE.Color(p.keyLightColor),
    keyLightIntensity: p.keyLightIntensity,
    hemiSkyColor: new THREE.Color(p.hemiSkyColor),
    hemiGroundColor: new THREE.Color(p.hemiGroundColor),
    hemiIntensity: p.hemiIntensity,
    coreLightColor: new THREE.Color(p.coreLightColor),
    coreLightIntensity: p.coreLightIntensity,
    rimLightColor: new THREE.Color(p.rimLightColor),
    rimLightIntensity: p.rimLightIntensity,
    lanternEmissive: p.lanternEmissive,
    bloomStrength: p.bloomStrength,
    bloomThreshold: p.bloomThreshold,
    exposure: p.exposure,
  };
}

export function copyAtmosphereLiveState(dst: AtmosphereLiveState, src: AtmosphereLiveState): void {
  dst.skyZenith.copy(src.skyZenith);
  dst.skyMid.copy(src.skyMid);
  dst.skyHorizon.copy(src.skyHorizon);
  dst.skySunGlow.copy(src.skySunGlow);
  dst.fogColor.copy(src.fogColor);
  dst.fogDensity = src.fogDensity;
  dst.oceanDeep.copy(src.oceanDeep);
  dst.oceanShallow.copy(src.oceanShallow);
  dst.oceanFoam.copy(src.oceanFoam);
  dst.oceanHighlight.copy(src.oceanHighlight);
  dst.mountainNear.copy(src.mountainNear);
  dst.mountainFar.copy(src.mountainFar);
  dst.mountainMist.copy(src.mountainMist);
  dst.mountainRidge.copy(src.mountainRidge);
  dst.cloudLight.copy(src.cloudLight);
  dst.cloudShadow.copy(src.cloudShadow);
  dst.foliageTint.copy(src.foliageTint);
  dst.foliageWarmth = src.foliageWarmth;
  dst.sunCore.copy(src.sunCore);
  dst.sunCorona.copy(src.sunCorona);
  dst.sunOuter.copy(src.sunOuter);
  dst.eclipseFactor = src.eclipseFactor;
  dst.starIntensity = src.starIntensity;
  dst.keyLightColor.copy(src.keyLightColor);
  dst.keyLightIntensity = src.keyLightIntensity;
  dst.hemiSkyColor.copy(src.hemiSkyColor);
  dst.hemiGroundColor.copy(src.hemiGroundColor);
  dst.hemiIntensity = src.hemiIntensity;
  dst.coreLightColor.copy(src.coreLightColor);
  dst.coreLightIntensity = src.coreLightIntensity;
  dst.rimLightColor.copy(src.rimLightColor);
  dst.rimLightIntensity = src.rimLightIntensity;
  dst.lanternEmissive = src.lanternEmissive;
  dst.bloomStrength = src.bloomStrength;
  dst.bloomThreshold = src.bloomThreshold;
  dst.exposure = src.exposure;
}

export function lerpAtmosphereLiveState(
  out: AtmosphereLiveState,
  from: AtmosphereLiveState,
  to: AtmosphereLiveState,
  t: number,
): void {
  const k = THREE.MathUtils.clamp(t, 0, 1);
  out.skyZenith.lerpColors(from.skyZenith, to.skyZenith, k);
  out.skyMid.lerpColors(from.skyMid, to.skyMid, k);
  out.skyHorizon.lerpColors(from.skyHorizon, to.skyHorizon, k);
  out.skySunGlow.lerpColors(from.skySunGlow, to.skySunGlow, k);
  out.fogColor.lerpColors(from.fogColor, to.fogColor, k);
  out.fogDensity = THREE.MathUtils.lerp(from.fogDensity, to.fogDensity, k);
  out.oceanDeep.lerpColors(from.oceanDeep, to.oceanDeep, k);
  out.oceanShallow.lerpColors(from.oceanShallow, to.oceanShallow, k);
  out.oceanFoam.lerpColors(from.oceanFoam, to.oceanFoam, k);
  out.oceanHighlight.lerpColors(from.oceanHighlight, to.oceanHighlight, k);
  out.mountainNear.lerpColors(from.mountainNear, to.mountainNear, k);
  out.mountainFar.lerpColors(from.mountainFar, to.mountainFar, k);
  out.mountainMist.lerpColors(from.mountainMist, to.mountainMist, k);
  out.mountainRidge.lerpColors(from.mountainRidge, to.mountainRidge, k);
  out.cloudLight.lerpColors(from.cloudLight, to.cloudLight, k);
  out.cloudShadow.lerpColors(from.cloudShadow, to.cloudShadow, k);
  out.foliageTint.lerpColors(from.foliageTint, to.foliageTint, k);
  out.foliageWarmth = THREE.MathUtils.lerp(from.foliageWarmth, to.foliageWarmth, k);
  out.sunCore.lerpColors(from.sunCore, to.sunCore, k);
  out.sunCorona.lerpColors(from.sunCorona, to.sunCorona, k);
  out.sunOuter.lerpColors(from.sunOuter, to.sunOuter, k);
  out.eclipseFactor = THREE.MathUtils.lerp(from.eclipseFactor, to.eclipseFactor, k);
  out.starIntensity = THREE.MathUtils.lerp(from.starIntensity, to.starIntensity, k);
  out.keyLightColor.lerpColors(from.keyLightColor, to.keyLightColor, k);
  out.keyLightIntensity = THREE.MathUtils.lerp(from.keyLightIntensity, to.keyLightIntensity, k);
  out.hemiSkyColor.lerpColors(from.hemiSkyColor, to.hemiSkyColor, k);
  out.hemiGroundColor.lerpColors(from.hemiGroundColor, to.hemiGroundColor, k);
  out.hemiIntensity = THREE.MathUtils.lerp(from.hemiIntensity, to.hemiIntensity, k);
  out.coreLightColor.lerpColors(from.coreLightColor, to.coreLightColor, k);
  out.coreLightIntensity = THREE.MathUtils.lerp(from.coreLightIntensity, to.coreLightIntensity, k);
  out.rimLightColor.lerpColors(from.rimLightColor, to.rimLightColor, k);
  out.rimLightIntensity = THREE.MathUtils.lerp(from.rimLightIntensity, to.rimLightIntensity, k);
  out.lanternEmissive = THREE.MathUtils.lerp(from.lanternEmissive, to.lanternEmissive, k);
  out.bloomStrength = THREE.MathUtils.lerp(from.bloomStrength, to.bloomStrength, k);
  out.bloomThreshold = THREE.MathUtils.lerp(from.bloomThreshold, to.bloomThreshold, k);
  out.exposure = THREE.MathUtils.lerp(from.exposure, to.exposure, k);
}
