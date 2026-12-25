export interface SunLoreEntry {
  id: number;
  nameEn: string;
  nameVi: string;
  titleCn: string;
  description: string;
  hueShift: number;
}

export const SUN_LORE: readonly SunLoreEntry[] = [
  {
    id: 0,
    nameEn: "First Flame of Xihe",
    nameVi: "Hi Hòa Sơ Dương",
    titleCn: "羲和初陽",
    description: "Mặt trời trưởng nam, cất cánh đầu tiên từ cành cao nhất cây Phù Tang khi màn sương Thang Cốc vừa hé mở.",
    hueShift: 0.0,
  },
  {
    id: 1,
    nameEn: "Crimson Feather",
    nameVi: "Xích Vũ Kim Ô",
    titleCn: "赤羽金烏",
    description: "Mang đôi cánh rực màu chu sa, kéo theo vệt lửa hổ phách xé ngang tầng mây sơn thủy phía Đông.",
    hueShift: -0.025,
  },
  {
    id: 2,
    nameEn: "Jade Dew Dawn",
    nameVi: "Ngọc Lộ Thần Hi",
    titleCn: "玉露晨曦",
    description: "Tắm mình trong xoáy nước ấm Thang Cốc, phản chiếu sắc ngọc bích lên từng vòng sóng đồng tâm.",
    hueShift: 0.02,
  },
  {
    id: 3,
    nameEn: "Gilded Meridian",
    nameVi: "Kim Luân Chính Ngọ",
    titleCn: "金輪正午",
    description: "Mặt trời rực rỡ nhất tại thiên đỉnh, đánh thức các cổ tự trên bốn vòng Hỗn Thiên Nghi.",
    hueShift: 0.01,
  },
  {
    id: 4,
    nameEn: "Cinnabar Spire",
    nameVi: "Đan Đỉnh Hỏa Luân",
    titleCn: "丹鼎火輪",
    description: "Nghỉ ngơi gần các bảo tháp bay, thắp sáng hàng trăm ô cửa đèn lồng giữa biển mây.",
    hueShift: -0.03,
  },
  {
    id: 5,
    nameEn: "Amber Canopy",
    nameVi: "Hổ Phách Phù Tang",
    titleCn: "琥珀扶桑",
    description: "Ẩn sâu trong tầng lá đa sắc, nhuộm ánh mật ong lên thân rễ cổ thụ ngàn năm.",
    hueShift: 0.005,
  },
  {
    id: 6,
    nameEn: "Solstice Ember",
    nameVi: "Chí Nhật Tàn Hỏa",
    titleCn: "至日殘火",
    description: "Khi Nhật Thực Chí giáng xuống, vành lửa của nó rực sáng dữ dội quanh lõi nhật thực đen tuyền.",
    hueShift: -0.04,
  },
  {
    id: 7,
    nameEn: "Celestial Astrolabe",
    nameVi: "Thiên Cơ Tinh Luân",
    titleCn: "天機星輪",
    description: "Hòa nhịp chuyển động với vòng đồng cổ, dẫn đường cho các tinh tú trong đêm Triều Sao.",
    hueShift: 0.03,
  },
  {
    id: 8,
    nameEn: "Cloud-Sea Lantern",
    nameVi: "Vân Hải Đăng Dương",
    titleCn: "雲海燈陽",
    description: "Tỏa ánh sáng dịu nhẹ xuyên qua dãy núi sơn thủy mù sương ở rìa biển Đông.",
    hueShift: 0.015,
  },
  {
    id: 9,
    nameEn: "Tanggu Horizon",
    nameVi: "Thang Cốc Quy Hải",
    titleCn: "湯谷歸海",
    description: "Mặt trời cuối cùng trong chu kỳ Thập Nhật, khép vòng tuần hoàn từ đỉnh Phù Tang về mặt biển.",
    hueShift: -0.015,
  },
];

export interface PagodaLoreEntry {
  id: number;
  nameEn: string;
  nameVi: string;
  description: string;
  angle: number;
  radius: number;
  elevation: number;
  tiers: number;
  scale: number;
}

export const PAGODA_CONFIGS: readonly PagodaLoreEntry[] = [
  {
    id: 0,
    nameEn: "East Gate Lantern Pavilion",
    nameVi: "Đông Môn Đăng Các",
    description: "Đình vọng nhật hướng Đông, nơi đón ánh bình minh đầu tiên khi Kim Ô rời cành.",
    angle: 0.52,
    radius: 14.8,
    elevation: 2.8,
    tiers: 3,
    scale: 1.05,
  },
  {
    id: 1,
    nameEn: "Tanggu Tide Shrine",
    nameVi: "Thang Cốc Triều Miếu",
    description: "Miếu cổ lơ lửng ngay trên mép xoáy nước phát quang, lắng nghe nhịp thủy triều huyền thoại.",
    angle: 2.38,
    radius: 13.8,
    elevation: 2.3,
    tiers: 2,
    scale: 0.96,
  },
  {
    id: 2,
    nameEn: "Cloud-Bridge Pagoda",
    nameVi: "Vân Kiều Bảo Tháp",
    description: "Bảo tháp ba tầng trôi giữa biển mây phía Tây, thắp đèn dẫn lối cho mặt trời hồi quy.",
    angle: 3.72,
    radius: 19.6,
    elevation: 6.4,
    tiers: 3,
    scale: 1.15,
  },
  {
    id: 3,
    nameEn: "Astrolabe Watchtower",
    nameVi: "Quan Tinh Lâu",
    description: "Đài quan sát thiên văn nằm sát vòng Hỗn Thiên Nghi, ghi chép chu kỳ Thập Nhật.",
    angle: 5.18,
    radius: 16.5,
    elevation: 4.9,
    tiers: 2,
    scale: 0.92,
  },
  {
    id: 4,
    nameEn: "High Mist Sanctuary",
    nameVi: "Thượng Vụ Tiên Đình",
    description: "Tiên đình trên mỏm đá bay cao phía Bắc, ẩn hiện giữa tầng mây sơn thủy.",
    angle: 1.38,
    radius: 23.2,
    elevation: 9.2,
    tiers: 3,
    scale: 1.1,
  },
];

export type CameraPresetId = "overview" | "shrines" | "armillary" | "crow";

export interface CameraPresetConfig {
  id: CameraPresetId;
  nameEn: string;
  nameVi: string;
  position: [number, number, number];
  target: [number, number, number];
  followCrow?: boolean;
}

export const CAMERA_PRESETS: readonly CameraPresetConfig[] = [
  {
    id: "overview",
    nameEn: "Mythic Panorama",
    nameVi: "Toàn Cảnh Phù Tang",
    position: [0, 17.8, 56],
    target: [0, 13.0, 0],
  },
  {
    id: "shrines",
    nameEn: "Root Shrines & Pagodas",
    nameVi: "Đình Bay & Gốc Rễ",
    position: [13.5, 6.2, 22.0],
    target: [0, 5.4, 0],
  },
  {
    id: "armillary",
    nameEn: "Armillary Canopy",
    nameVi: "Vòng Hỗn Thiên Nghi",
    position: [-18.5, 21.5, 22.5],
    target: [0, 14.5, 0],
  },
  {
    id: "crow",
    nameEn: "Follow Golden Crow",
    nameVi: "Bám Theo Kim Ô",
    position: [8, 22, 28],
    target: [0, 20, 0],
    followCrow: true,
  },
];
