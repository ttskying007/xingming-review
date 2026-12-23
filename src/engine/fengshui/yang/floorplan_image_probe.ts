/**
 * 户型图图像诊断 + 规范化（Node/浏览器双端纯函数）
 *
 * 背景：CubiCasa5k 与 Otsu/Canny 传统管线都假定输入为"白底俯视平面图"。
 * 用户上传的效果图/深色截图/宽幅图纸（带图框图签）会导致：
 *   - AI 输出大面积 Background/Other → 房间几乎为 0
 *   - 传统 CV 的 Otsu 阈值随白底占比上漂 → 细墙丢失、墙网断裂 → 输出碎片化"混乱"
 *
 * 本模块在识别前做两件事：
 *   1. 诊断（verdict）：判断图片类型，给出可读的原因
 *   2. 规范化（normalize）：深色图反色 → 白底；白边/图签裁剪 → 内容占比提升
 *
 * 架构位置: src/engine/fengshui/yang/floorplan_image_probe.ts
 */

/** 图片类型判定结论 */
export type ImageVerdict = 'floorplan' | 'cad' | 'dark' | 'render' | 'photo' | 'unknown';

export interface ImageDiagnosis {
  verdict: ImageVerdict;
  /** 深色像素占比（亮度 < 60） */
  darkRatio: number;
  /** 白色像素占比（亮度 > 240） */
  whiteRatio: number;
  /** 平均饱和度（0-255，越高越像渲染效果图） */
  colorfulness: number;
  /** 灰度像素占比（|R-G|、|G-B| 都 < 12） */
  grayRatio: number;
  /** 宽高比（w / h） */
  aspect: number;
  /** 用户可读的原因说明 */
  reason: string;
}

/**
 * 诊断图片类型（仅采样分析，O(wh/8) 级）
 * @param rgb [w*h*3] 0-255
 */
export function diagnoseImage(rgb: Uint8Array, w: number, h: number): ImageDiagnosis {
  const total = w * h;
  const step = Math.max(1, Math.floor(total / 200_000)); // 大图采样
  let dark = 0, white = 0, gray = 0, satSum = 0, cnt = 0;
  for (let p = 0; p < total; p += step) {
    const r = rgb[p * 3], g = rgb[p * 3 + 1], b = rgb[p * 3 + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (lum < 60) dark++;
    if (lum > 240) white++;
    if (mx - mn < 12) gray++;
    satSum += mx - mn;
    cnt++;
  }
  const darkRatio = dark / cnt;
  const whiteRatio = white / cnt;
  const grayRatio = gray / cnt;
  const colorfulness = satSum / cnt;
  const aspect = w / h;

  let verdict: ImageVerdict;
  let reason: string;
  if (darkRatio > 0.55 && grayRatio > 0.65) {
    verdict = 'dark';
    reason = `图片整体偏暗（深色像素占 ${(darkRatio * 100).toFixed(0)}%），请上传白底清晰的户型平面图（黑白线稿或彩色平面图均可）`;
  } else if (colorfulness > 30 && whiteRatio < 0.15) {
    verdict = 'render';
    reason = '图片疑似效果图或照片（非俯视平面视角），请上传平面视角的户型图（白底平面图/线稿图）';
  } else if (colorfulness > 18 && whiteRatio < 0.25) {
    verdict = 'photo';
    reason = '图片色彩丰富，疑似实景照片/效果图，请上传俯视平面图';
  } else if (whiteRatio > 0.3 && grayRatio > 0.5) {
    verdict = 'cad';
    reason = '识别为白底图纸（可能含图框/图签），已尝试裁剪边缘后识别';
  } else if (whiteRatio > 0.2 && grayRatio > 0.35) {
    verdict = 'floorplan';
    reason = '图片接近白底平面图，可直接识别';
  } else {
    verdict = 'unknown';
    reason = '图片类型无法确认，已按平面图尝试识别';
  }
  return { verdict, darkRatio, whiteRatio, colorfulness, grayRatio, aspect, reason };
}

export interface NormalizeResult {
  /** 规范化后的 RGB 数据（尺寸可能变化） */
  rgb: Uint8Array;
  w: number;
  h: number;
  /** 裁剪起点（原图坐标系，用于坐标补偿） */
  offsetX: number;
  offsetY: number;
  /** 是否执行了反色（深色图 → 白底） */
  inverted: boolean;
  /** 是否执行了白边/图签裁剪 */
  cropped: boolean;
  /** 是否发生了任何变更 */
  changed: boolean;
}

/**
 * 规范化：①深色图反色 ②白边裁剪（限制：仅当内容占比 > 40% 且 < 98% 时裁剪，
 * 且单侧边距至少 2% 才裁，防止误裁效果图边缘）
 */
export function normalizeImage(rgb: Uint8Array, w: number, h: number): NormalizeResult {
  let data = rgb;
  let curW = w, curH = h;
  let inverted = false, cropped = false;

  // 1. 深色判定：整图亮度分布（采样）
  const total = curW * curH;
  const step = Math.max(1, Math.floor(total / 100_000));
  let darkCnt = 0, cnt = 0;
  for (let p = 0; p < total; p += step) {
    const lum = 0.299 * data[p * 3] + 0.587 * data[p * 3 + 1] + 0.114 * data[p * 3 + 2];
    if (lum < 60) darkCnt++;
    cnt++;
  }
  if (darkCnt / cnt > 0.55) {
    // 反色 → 白底（CAD 深底图/暗色渲染平面图）
    const inv = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) inv[i] = 255 - data[i];
    data = inv;
    inverted = true;
  }

  // 2. 白边裁剪（基于反色后的亮度）
  const lum = new Uint8Array(curW * curH);
  let minLum = 255, maxLum = 0;
  for (let p = 0; p < curW * curH; p++) {
    const v = 0.299 * data[p * 3] + 0.587 * data[p * 3 + 1] + 0.114 * data[p * 3 + 2];
    lum[p] = v;
    if (v < minLum) minLum = v;
    if (v > maxLum) maxLum = v;
  }
  const isDark = (v: number): boolean => v < (maxLum * 0.55 + 30); // 内容 = 明显暗于背景
  let x0 = 0, y0 = 0, x1 = curW - 1, y1 = curH - 1;
  // 每边统计内容边界（按行/列采样，容错少量噪声）
  const rowHas = (y: number): boolean => {
    for (let x = 0; x < curW; x += Math.max(1, curW >> 6)) if (isDark(lum[y * curW + x])) return true;
    return false;
  };
  const colHas = (x: number): boolean => {
    for (let y = 0; y < curH; y += Math.max(1, curH >> 6)) if (isDark(lum[y * curW + x])) return true;
    return false;
  };
  while (y0 < y1 && !rowHas(y0) && (y0 + 1) * 100 / curH >= 2) y0++;
  while (y1 > y0 && !rowHas(y1) && (curH - y1) * 100 / curH >= 2) y1--;
  while (x0 < x1 && !colHas(x0) && (x0 + 1) * 100 / curW >= 2) x0++;
  while (x1 > x0 && !colHas(x1) && (curW - x1) * 100 / curW >= 2) x1--;
  const newW = x1 - x0 + 1, newH = y1 - y0 + 1;
  const contentRatio = (newW * newH) / (curW * curH);
  // 仅当裁剪幅度合理（内容占比 40%-98%）时执行，防止误裁内容密集图
  if (contentRatio >= 0.4 && contentRatio <= 0.98 && (newW !== curW || newH !== curH)) {
    const out = new Uint8Array(newW * newH * 3);
    for (let y = 0; y < newH; y++) {
      out.set(data.subarray((y0 + y) * curW * 3 + x0 * 3, (y0 + y) * curW * 3 + x0 * 3 + newW * 3), y * newW * 3);
    }
    data = out;
    curW = newW;
    curH = newH;
    cropped = true;
  }

  return { rgb: data, w: curW, h: curH, offsetX: x0, offsetY: y0, inverted, cropped, changed: inverted || cropped };
}

/** 诊断结论 → 失败提示文案（识别链抛出时携带，前端直接展示） */
/**
 * 把诊断结果转成一句人类提示。
 *
 * @unwired 已知未接线（B4851）：面板各自写文案（`softErrorMessage` / 指纹分流），这条无读者。
 */
export function diagnosisToHint(d: ImageDiagnosis): string {
  return d.reason;
}
