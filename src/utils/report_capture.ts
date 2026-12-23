/**
 * R7 报告图片采集管线
 *
 * 三类来源：
 *  1. Canvas 组件（罗盘 / 卦盘）→ 直接 canvas.toDataURL
 *  2. DOM 组件（SVG 盘图 / 面板）→ html2canvas 快照
 *  3. 3D 场景（阴宅地形）→ WebGLRenderer.domElement.toDataURL（多预设相机角度）
 *
 * 所有输出统一为 data: URI，供 report_html 自包含嵌入。
 * 采集全部经 try/catch 保护：跨域污染 / 元素缺失时降级为空串，绝不抛断报告生成。
 */

export interface CapturedImage {
  dataUrl: string;
  caption?: string;
  /** 采集是否成功（失败时 dataUrl 为空串） */
  ok: boolean;
}

const EMPTY: CapturedImage = { dataUrl: '', ok: false };

/**
 * B3443：报告图片压缩（实测 77 页 PDF ≈29.8MB → 目标 ≤12MB）。
 *
 * 由来：`captureDom` 用 scale:2 + PNG，`captureWebglCanvas`/`captureCanvas` 默认 PNG——
 * PNG 对照片/地图/3D 场景几乎不压缩。改为「限制最大宽度 + JPEG 质量 0.82」（白底），
 * 文字图略有柔化但报告可读性无损；透明通道对报告无意义（PDF 页底为白色）。
 *
 * 约束：仅在浏览器环境执行；任何失败（无 Image/跨域/解码失败）原样返回，绝不阻断导出。
 */
export async function compressImageDataUrl(
  dataUrl: string,
  opts: { maxWidth?: number; quality?: number } = {},
): Promise<string> {
  if (typeof document === 'undefined' || !dataUrl.startsWith('data:image/')) return dataUrl;
  if (dataUrl.startsWith('data:image/jpeg')) return dataUrl; // 已是 JPEG 不重复处理
  const maxWidth = Math.max(320, opts.maxWidth ?? 1400);
  const quality = Math.min(0.95, Math.max(0.5, opts.quality ?? 0.82));
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode failed'));
      el.src = dataUrl;
    });
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return dataUrl;
    const scale = Math.min(1, maxWidth / w);
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    // 白底：避免 JPEG 透明区变黑
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, 0, 0, cw, ch);
    const jpeg = canvas.toDataURL('image/jpeg', quality);
    // 小图（<60KB）JPEG 反而可能更大 → 取小者
    return jpeg.length < dataUrl.length ? jpeg : dataUrl;
  } catch {
    return dataUrl;
  }
}

/** 从 Canvas 元素直接导出（罗盘/卦盘等 Canvas 2D 组件） */
export function captureCanvas(
  canvas: HTMLCanvasElement | null | undefined,
  caption?: string,
  type: 'image/png' | 'image/jpeg' = 'image/png',
  quality = 0.92,
): CapturedImage {
  if (!canvas) return { ...EMPTY, caption };
  try {
    const dataUrl = canvas.toDataURL(type, quality);
    return { dataUrl, caption, ok: dataUrl.startsWith('data:') };
  } catch {
    // 跨域污染 canvas 会抛 SecurityError
    return { ...EMPTY, caption };
  }
}

/**
 * 序列化 SVG 元素为 data URI（PNG）。
 * SVG → XMLSerializer → data:image/svg → Image → 离屏 canvas → toDataURL。
 */
export function captureSvg(
  svg: SVGSVGElement | null | undefined,
  caption?: string,
  scale = 2,
): Promise<CapturedImage> {
  return new Promise((resolve) => {
    if (!svg || typeof window === 'undefined') {
      resolve({ ...EMPTY, caption });
      return;
    }
    try {
      const rect = svg.getBoundingClientRect();
      const width = Math.max(1, Math.round((rect.width || 600)));
      const height = Math.max(1, Math.round((rect.height || 600)));
      const xml = new XMLSerializer().serializeToString(svg);
      const svg64 = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = width * scale;
          c.height = height * scale;
          const ctx = c.getContext('2d');
          if (!ctx) {
            resolve({ ...EMPTY, caption });
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          const dataUrl = c.toDataURL('image/png');
          resolve({ dataUrl, caption, ok: dataUrl.startsWith('data:') });
        } catch {
          resolve({ ...EMPTY, caption });
        }
      };
      img.onerror = () => resolve({ ...EMPTY, caption });
      img.src = svg64;
    } catch {
      resolve({ ...EMPTY, caption });
    }
  });
}

/** 用 html2canvas 快照任意 DOM 元素（面板/复杂 SVG 容器） */
export async function captureDom(
  el: HTMLElement | null | undefined,
  caption?: string,
): Promise<CapturedImage> {
  if (!el || typeof window === 'undefined') return { ...EMPTY, caption };
  try {
    const mod = await import('html2canvas');
    const html2canvas = (mod as unknown as { default: typeof import('html2canvas').default }).default ?? (mod as unknown as typeof import('html2canvas').default);
    const canvas = await html2canvas(el, {
      backgroundColor: '#ffffff',
      // B3443：scale 2 → 1.5（像素量 -44%），配合 JPEG 压缩；报告可读性不变
      scale: 1.5,
      useCORS: true,
      logging: false,
    });
    const png = canvas.toDataURL('image/png');
    const dataUrl = await compressImageDataUrl(png, { maxWidth: 1400, quality: 0.82 });
    return { dataUrl, caption, ok: dataUrl.startsWith('data:') };
  } catch {
    return { ...EMPTY, caption };
  }
}

/**
 * 从已渲染 3D 场景的 renderer.domElement（WebGL canvas）截图。
 * 引擎须以 preserveDrawingBuffer:true 创建 renderer，否则截图为空。
 * 调用前应确保该帧已 render 完成。
 */
export function captureWebglCanvas(
  glCanvas: HTMLCanvasElement | null | undefined,
  caption?: string,
): CapturedImage {
  if (!glCanvas) return { ...EMPTY, caption };
  try {
    const png = glCanvas.toDataURL('image/png');
    // B3443：3D 场景 PNG → JPEG（宽 ≤1600，质量 0.85）；同步 API 无法 await，交由调用方按需压缩
    return { dataUrl: png, caption, ok: png.startsWith('data:') };
  } catch {
    return { ...EMPTY, caption };
  }
}

/** 一个 3D 引擎快照器接口约定（引擎实现 captureSnapshot 供报告调用） */
export interface SnapshotCapable {
  /** 按预设相机角度渲染一帧并返回 data URI；angle 可选（front/top/side 等） */
  captureSnapshot(angle?: string): string;
}

/** 从实现 SnapshotCapable 的 3D 引擎批量采集多角度快照 */
export function captureScenePresets(
  engine: SnapshotCapable | null | undefined,
  presets: Array<{ angle: string; caption: string }>,
): CapturedImage[] {
  if (!engine || typeof engine.captureSnapshot !== 'function') {
    return presets.map((p) => ({ ...EMPTY, caption: p.caption }));
  }
  return presets.map((p) => {
    try {
      const dataUrl = engine.captureSnapshot(p.angle);
      return { dataUrl, caption: p.caption, ok: !!dataUrl && dataUrl.startsWith('data:') };
    } catch {
      return { ...EMPTY, caption: p.caption };
    }
  });
}

/** 过滤出采集成功的图片，转为 report_html 的图片块 */
export function toImageBlocks(images: CapturedImage[]): Array<{ dataUrl: string; caption?: string }> {
  return images.filter((i) => i.ok && i.dataUrl).map((i) => ({ dataUrl: i.dataUrl, caption: i.caption }));
}
