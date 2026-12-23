/**
 * B1156：本地无人机正射影像导入——GeoTIFF 解析模块（B1150 诚实边界收口）
 *
 * 背景：在线卫星源极限 z17≈1.03m/px（城市正射级），无人机级 5-15cm/px 需本地正射导入。
 * 评估报告：docs/无人机正射影像导入通道评估_B1155_20260920.md。
 *
 * 设计约束：
 *  - 数据全本地解析（File API→ArrayBuffer），不入服务端、不上传（红线：地理出站唯一通道是服务端，
 *    本模块为用户本地资产导入，不产生网络请求——geotiff 仅本地 ArrayBuffer 解析）；
 *  - 坐标系首版仅接受 EPSG:4326 / EPSG:3857（3857 线性反解为 4326），UTM 诚实拒绝并提示导出 4326；
 *  - 降采样读：readRasters({ width, height }) 让库内部选最佳金字塔层级，输出上限 maxPx（默认 4096²）；
 *  - 诚实标注：返回 mPerPx 实测值与 degraded（超出 maxPx 降采样）标记，由 UI 角标展示；
 *  - 本模块**零 DOM**（返回 RGBA 数组），Canvas 构建在引擎 applyOrthoTexture 内，保证 Node 可测。
 */
/**
 * B4310 —— geotiff 改为**函数内动态 import**。
 *
 * 原因：`geotiff` 依赖 `web-worker`，而 `web-worker` 在 **worker_threads 线程里加载即崩**
 * （`Cannot destructure property 'mod' of workerData`）⇒ 阴宅一旦搬进 Node worker，
 * 静态 import 会让 worker 启动就 exit 1（实测 `[engine_pool] worker 异常 … worker exit 1`）。
 * 这里只有 TIFF 解码用到它，动态化后 worker 加载期不再触碰该包。
 */
import { logger } from '../../../utils/logger';

/** 正射影像解析结果（零 DOM，RGBA 平铺数组） */
export interface OrthoImage {
  /** RGBA 平铺（length = width*height*4） */
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  /** 解析后地理范围 [minLng, minLat, maxLng, maxLat]（恒为 EPSG:4326） */
  bbox: [number, number, number, number];
  /** 源坐标系标识（诚实标注 3857 是否经反解） */
  sourceSrs: 'EPSG:4326' | 'EPSG:3857';
  /** 实测地面分辨率 m/px（输出网格，非原图声称值） */
  mPerPx: number;
  /** true=原图超出 maxPx 被降采样 */
  degraded: boolean;
}

/** 输出纹理边长上限（B1156：4096²，覆盖 ~600m @10cm/px；GPU 内存有界） */
export const ORTHO_MAX_PX = 4096;

/** Web Mercator y→纬度（EPSG:3857 反解，线性 x 即经度） */
function mercatorYToLat(y: number): number {
  return Math.atan(Math.sinh(y / 6378137)) * 180 / Math.PI;
}

function bbox3857To4326(bb: number[]): [number, number, number, number] {
  // x 线性：lng = x / 6378137 * 180/π
  const d = 180 / Math.PI / 6378137;
  return [bb[0] * d, mercatorYToLat(bb[1]), bb[2] * d, mercatorYToLat(bb[3])];
}

/**
 * 解析正射 GeoTIFF → OrthoImage。
 * @param buffer GeoTIFF 文件 ArrayBuffer（来自 File.arrayBuffer()，纯本地）
 * @param opts.maxPx 输出边长上限（默认 ORTHO_MAX_PX）
 * @throws Error：非 4326/3857 坐标系（诚实提示导出 4326）；无地理参考；样本数 <3（非 RGB）
 */
export async function parseOrthoGeoTiff(
  buffer: ArrayBuffer,
  opts: { maxPx?: number } = {},
): Promise<OrthoImage> {
  const maxPx = Math.max(256, opts.maxPx ?? ORTHO_MAX_PX);
  const { fromArrayBuffer } = await import('geotiff');   // B4310：见文件头说明
  const tiff = await fromArrayBuffer(buffer);
  const image = await tiff.getImage();

  const bboxRaw = image.getBoundingBox();
  if (!bboxRaw || bboxRaw.length !== 4) {
    throw new Error('正射影像缺少地理参考（无 GeoTIFF bbox），请在成图软件嵌入坐标信息');
  }
  const geoKeys = image.getGeoKeys?.() ?? {};
  const epsg = Number(geoKeys.GeographicTypeGeoKey ?? geoKeys.ProjectedCSTypeGeoKey ?? 0);
  let bbox4326: [number, number, number, number];
  let sourceSrs: OrthoImage['sourceSrs'];
  if (epsg === 4326 || epsg === 0) {
    // epsg=0：部分成图软件不写 GeoKey 只写 Tiepoint/PixelScale bbox——按 4326 尝试（bbox 数值域校验）
    if (epsg === 0 && (Math.abs(bboxRaw[0]) > 180 || Math.abs(bboxRaw[1]) > 90)) {
      throw new Error(`正射影像坐标系未知（EPSG:${epsg}），请导出为 EPSG:4326 的 GeoTIFF`);
    }
    bbox4326 = [bboxRaw[0], bboxRaw[1], bboxRaw[2], bboxRaw[3]];
    sourceSrs = 'EPSG:4326';
  } else if (epsg === 3857) {
    bbox4326 = bbox3857To4326(bboxRaw);
    sourceSrs = 'EPSG:3857';
  } else {
    throw new Error(`正射影像坐标系为 EPSG:${epsg}，暂不支持——请在成图软件导出为 EPSG:4326（WGS84 经纬度）`);
  }

  // 降采样读：输出边长 ≤maxPx 保持纵横比（库内部按 width/height 选金字塔层级）
  const srcW = image.getWidth();
  const srcH = image.getHeight();
  const scale = Math.min(1, maxPx / Math.max(srcW, srcH));
  const outW = Math.max(1, Math.round(srcW * scale));
  const outH = Math.max(1, Math.round(srcH * scale));
  const samples = image.getSamplesPerPixel();
  if (samples < 3) {
    throw new Error(`正射影像样本数=${samples}（非 RGB），暂不支持`);
  }
  const raster = await image.readRasters({
    samples: [0, 1, 2],
    width: outW,
    height: outH,
  });
  const [r, g, b] = raster as unknown as Uint8Array[];
  const rgba = new Uint8ClampedArray(outW * outH * 4);
  for (let i = 0, j = 0; i < outW * outH; i++, j += 4) {
    rgba[j] = r[i];
    rgba[j + 1] = g[i];
    rgba[j + 2] = b[i];
    rgba[j + 3] = 255;
  }

  // 实测地面分辨率（诚实口径：按输出网格与 bbox 计算，非原图声称值）
  const [minLng, minLat, maxLng, maxLat] = bbox4326;
  const midLat = (minLat + maxLat) / 2;
  const mPerLng = 111320 * Math.cos(midLat * Math.PI / 180);
  const mPerPx = Math.max(
    (maxLng - minLng) * mPerLng / outW,
    (maxLat - minLat) * 110540 / outH,
  );
  const degraded = scale < 1;
  logger.info('Yin3D', `正射影像解析完成：${outW}×${outH}，${mPerPx.toFixed(3)}m/px${degraded ? '（已降采样）' : ''}，SRS=${sourceSrs}`);
  return { rgba, width: outW, height: outH, bbox: bbox4326, sourceSrs, mPerPx, degraded };
}

/** RGBA → HTMLCanvasElement（引擎侧贴图构建用；DOM 依赖隔离在本函数） */
export function orthoRgbaToCanvas(ortho: Pick<OrthoImage, 'rgba' | 'width' | 'height'>): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = ortho.width;
  canvas.height = ortho.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('正射 Canvas 2D 上下文创建失败');
  const imgData = ctx.createImageData(ortho.width, ortho.height);
  imgData.data.set(ortho.rgba);
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}
