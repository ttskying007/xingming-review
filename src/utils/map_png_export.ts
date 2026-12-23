/**
 * 地图 PNG 高清导出（X.1）
 *
 * 在既有"截图导出"基础上扩展：
 * - 高清倍率（默认 2x，画布上限 4096*4096，超限自动降倍率）
 * - 合成层：底图瓦片 + 热区 ImageOverlay + canvas renderer 矢量层（V1.3）
 *   + SVG overlay 矢量层 + DOM 标注文本
 * - 图例面板合成（右下角）+ 标题（左上角）+ 热区色带说明
 * 无第三方截图库依赖（html2canvas 等不引入）。
 */

import { localDateTimeValue } from './local_time';   // B5100：图上时间戳用本地时间

/** 画布单边上限（分块绘制上限 4096*4096） */
const MAX_CANVAS_EDGE = 4096;

/** S3：roundRect 特性检测，旧浏览器降级为直角 rect，避免导出直接报错 */
function pathRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  if (typeof (ctx as any).roundRect === 'function') {
    (ctx as any).roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

export interface PngLegendItem {
  label: string;
  color: string;
}

export interface ExportMapPngOptions {
  /** 高清倍率（默认 2；超出 4096 上限时自动降低） */
  scale?: number;
  /** 图例条目（缺省不绘制图例面板） */
  legend?: PngLegendItem[];
  /** 标题（左上角） */
  title?: string;
  /** 是否附加热区色带说明条（默认自动：容器内存在 ImageOverlay 时绘制） */
  heatmapBar?: boolean;
  /** 下载文件名（缺省 fengshui-map-{ts}.png） */
  fileName?: string;
}

/** SVG 元素 → Image（矢量层栅格化） */
function svgToImage(svg: SVGSVGElement): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    try {
      const xml = new XMLSerializer().serializeToString(svg);
      const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

/** 绘制右下角图例面板 */
function drawLegend(ctx: CanvasRenderingContext2D, w: number, h: number, items: PngLegendItem[]): void {
  if (items.length === 0) return;
  const rowH = 16;
  const pad = 10;
  const boxW = 140;
  const boxH = pad * 2 + 14 + items.length * rowH;
  const x = w - boxW - 12;
  const y = h - boxH - 12;
  ctx.save();
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.strokeStyle = 'rgba(42,42,78,0.8)';
  ctx.beginPath();
  pathRoundRect(ctx, x, y, boxW, boxH, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('图例', x + pad, y + pad + 10);
  ctx.font = '10px sans-serif';
  items.forEach((item, i) => {
    const ry = y + pad + 14 + i * rowH + 4;
    ctx.fillStyle = item.color;
    ctx.fillRect(x + pad, ry, 10, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(item.label, x + pad + 16, ry + 9);
  });
  ctx.restore();
}

/** 绘制热区色带说明条（图例上方） */
function drawHeatmapBar(ctx: CanvasRenderingContext2D, w: number, h: number, legendRows: number): void {
  const barW = 140;
  const barH = 10;
  const x = w - barW - 12;
  const legendH = legendRows > 0 ? 20 + 14 + legendRows * 16 + 12 : 0;
  const y = h - legendH - barH - 34;
  ctx.save();
  const grad = ctx.createLinearGradient(x, 0, x + barW, 0);
  grad.addColorStop(0, 'rgb(59,76,192)');
  grad.addColorStop(0.25, 'rgb(80,180,200)');
  grad.addColorStop(0.5, 'rgb(110,200,110)');
  grad.addColorStop(0.75, 'rgb(235,200,70)');
  grad.addColorStop(1, 'rgb(220,60,50)');
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.beginPath();
  pathRoundRect(ctx, x - 6, y - 16, barW + 12, barH + 30, 6);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.font = '9px sans-serif';
  ctx.fillText('穴位吉凶热区', x, y - 4);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, barW, barH);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('凶/低', x, y + barH + 10);
  ctx.fillText('吉/高', x + barW - 24, y + barH + 10);
  ctx.restore();
}

/**
 * 合成 Leaflet 地图容器为高清 PNG dataURL（含热区/矢量层/图例）。
 * 失败（容器过小/跨域污染）返回 null。
 */
export async function composeLeafletMapDataUrl(container: HTMLElement, options: ExportMapPngOptions = {}): Promise<string | null> {
  const rect = container.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return null;

  // 倍率钳制：单边不超过 4096
  const wanted = Math.max(1, options.scale ?? 2);
  const scale = Math.min(wanted, MAX_CANVAS_EDGE / rect.width, MAX_CANVAS_EDGE / rect.height);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(rect.width * scale);
  canvas.height = Math.round(rect.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#0a0a1a';
  ctx.fillRect(0, 0, rect.width, rect.height);

  // 1) 底图瓦片 + 热区/图片叠加层（img.leaflet-image-layer 即 ImageOverlay）
  const imgs = container.querySelectorAll('img.leaflet-tile, img.leaflet-image-layer');
  let hasImageOverlay = false;
  imgs.forEach(el => {
    const img = el as HTMLImageElement;
    if (img.classList.contains('leaflet-image-layer')) hasImageOverlay = true;
    const r = img.getBoundingClientRect();
    try {
      ctx.drawImage(img, r.left - rect.left, r.top - rect.top, r.width, r.height);
    } catch { /* 跨域瓦片绘制失败跳过 */ }
  });

  // 2) canvas renderer 矢量层（V1.3 面/线几何）
  container.querySelectorAll('.leaflet-overlay-pane canvas').forEach(el => {
    const c = el as HTMLCanvasElement;
    const r = c.getBoundingClientRect();
    try {
      ctx.drawImage(c, r.left - rect.left, r.top - rect.top, r.width, r.height);
    } catch { /* ignore */ }
  });

  // 3) SVG 矢量层（默认 renderer 的多边形/折线）
  const svgs = Array.from(container.querySelectorAll('.leaflet-overlay-pane svg')) as SVGSVGElement[];
  for (const svg of svgs) {
    const img = await svgToImage(svg);
    if (!img) continue;
    const r = svg.getBoundingClientRect();
    try {
      ctx.drawImage(img, r.left - rect.left, r.top - rect.top, r.width, r.height);
    } catch { /* ignore */ }
  }

  // 4) DOM 标注（divIcon 文本简化绘制）
  container.querySelectorAll('.leaflet-marker-pane > div').forEach(el => {
    const text = (el.textContent || '').trim();
    if (!text) return;
    const r = el.getBoundingClientRect();
    const x = r.left - rect.left;
    const y = r.top - rect.top;
    ctx.save();
    ctx.font = '11px sans-serif';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(10,22,40,0.72)';
    ctx.beginPath();
    pathRoundRect(ctx, x, y, tw + 8, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(text, x + 4, y + 12);
    ctx.restore();
  });

  // 5) 标题 + 热区色带 + 图例合成
  if (options.title) {
    ctx.save();
    ctx.font = 'bold 14px sans-serif';
    const tw = ctx.measureText(options.title).width;
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.beginPath();
    pathRoundRect(ctx, 10, 10, tw + 20, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(options.title, 20, 28);
    ctx.restore();
  }
  const legend = options.legend ?? [];
  if (options.heatmapBar ?? hasImageOverlay) {
    drawHeatmapBar(ctx, rect.width, rect.height, legend.length);
  }
  drawLegend(ctx, rect.width, rect.height, legend);

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null; // 画布被跨域瓦片污染时 toDataURL 抛错
  }
}

/**
 * 导出 Leaflet 地图容器为高清 PNG 文件下载。
 * @returns 是否成功触发下载
 */
export async function exportLeafletMapPng(container: HTMLElement, options: ExportMapPngOptions = {}): Promise<boolean> {
  const url = await composeLeafletMapDataUrl(container, options);
  if (!url) return false;
  const link = document.createElement('a');
  link.download = options.fileName ?? `fengshui-map-${Date.now()}.png`;
  link.href = url;
  link.click();
  return true;
}

/** Cesium 截图合成选项（形峦多视角输出） */
export interface ComposeCaptureOptions {
  /** 标题（左上角，如「形峦 · 左看青龙砂」） */
  title: string;
  /** 副标题（标题下方视角说明，如 SKETCH_VIEW_PRESET_INFO.desc） */
  subtitle?: string;
  /** 相机朝向（度，正北0°顺时针）——指北针按 -heading 旋转（俯仰倾斜忽略，近似标注） */
  headingDeg?: number;
}

/**
 * Cesium 截图合成（形峦多视角）：Cesium WebGL canvas 为底（preserveDrawingBuffer 已开），
 * 离屏 canvas 叠绘标题/视角说明/指北针/时间戳。
 * 取舍说明：3D 视图常显 DOM 覆盖层仅警告条与交互面板（不该入画），
 * 实体标注已在 WebGL 帧内，无需 html2canvas 合成 DOM 层——
 * 故采用「canvas 为底 + 程序绘标识」最小方案（复用 drawLegend 风格，零新依赖）。
 * 基底加载失败返回 null（调用方回退原始 dataURL）。
 */
export async function composeCesiumCaptureDataUrl(baseDataUrl: string, options: ComposeCaptureOptions): Promise<string | null> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error('base image load failed')); img.src = baseDataUrl; });
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w < 10 || h < 10) return null;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  // 字号随截图分辨率缩放（Cesium canvas 通常为 CSS 尺寸 × devicePixelRatio）
  const k = Math.max(1, w / 1000);
  ctx.save();
  // 标题（左上角）
  ctx.font = `bold ${Math.round(16 * k)}px sans-serif`;
  const tw = ctx.measureText(options.title).width;
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.beginPath(); pathRoundRect(ctx, 10 * k, 10 * k, tw + 20 * k, 26 * k, 6 * k); ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(options.title, 20 * k, 28 * k);
  // 副标题（视角说明）
  if (options.subtitle) {
    ctx.font = `${Math.round(12 * k)}px sans-serif`;
    const sw = ctx.measureText(options.subtitle).width;
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.beginPath(); pathRoundRect(ctx, 10 * k, 40 * k, sw + 16 * k, 20 * k, 5 * k); ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(options.subtitle, 18 * k, 54 * k);
  }
  // 指北针（右上角）：相机 heading=0（朝北看）时箭头朝上，屏幕方位角 = -heading（俯仰倾斜忽略）
  const cx = w - 34 * k, cy = 44 * k, r = 22 * k;
  ctx.translate(cx, cy);
  ctx.rotate(-(options.headingDeg ?? 0) * Math.PI / 180);
  ctx.fillStyle = 'rgba(15,23,42,0.8)';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(r * 0.28, r * 0.35); ctx.lineTo(0, r * 0.12); ctx.lineTo(-r * 0.28, r * 0.35); ctx.closePath(); ctx.fill();
  // N 标签在旋转系内绘制随箭头同步转（heading≠0 时「N 在上、箭头在左」并置会误导读图，复评 P2）
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `bold ${Math.round(11 * k)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r * 1.18);
  ctx.restore();
  // 时间戳（右下角）
  ctx.save();
  ctx.font = `${Math.round(10 * k)}px sans-serif`;
  /**
   * B5100 —— 图上**给人看**的时间戳必须是本地墙钟。
   * 旧写法 `toISOString()` 是 UTC：东八区导出的地图 PNG 右下角会比实际时间**早 8 小时**
   * （用户会以为导出的是几小时前的旧图）。UTC 只该用于存储/日志，不该用于展示。
   */
  const ts = localDateTimeValue().replace('T', ' ');
  const tw2 = ctx.measureText(ts).width;
  ctx.fillStyle = 'rgba(15,23,42,0.7)';
  ctx.beginPath(); pathRoundRect(ctx, w - tw2 - 20 * k, h - 26 * k, tw2 + 14 * k, 18 * k, 4 * k); ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'left';
  ctx.fillText(ts, w - tw2 - 13 * k, h - 13 * k);
  ctx.restore();
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
