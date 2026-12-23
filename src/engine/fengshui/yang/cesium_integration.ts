/**
 * Cesium.js 3D 地球集成引擎 v2.0
 * 
 * 功能:
 * 1. Google Earth DEM 数据加载
 * 2. 龙脉 3D 路径绘制
 * 3. 穴位地形剖面分析
 * 4. 风水要素空间标注
 * 
 * 架构位置：src/engine/fengshui/yang/cesium_integration.ts
 */

import * as Cesium from 'cesium';
import { logger } from '../../../utils/logger';   // B5217：控制台输出统一走 logger（src console 棘轮归零）
// 静态引入 Cesium Widgets 样式：与引擎同 chunk 打包（dev 经 Vite CSS 管道 /@fs 提供，
// prod 并入 cesium-vendor chunk），避免运行时再动态 import 外部 CSS 路径导致
// 「Failed to fetch dynamically imported module …/widgets.css」加载失败
import 'cesium/Build/Cesium/Widgets/widgets.css';
import { resolveAnnotationStyle } from '../annotation_schema';
import type { MapAnnotation } from '../annotation_schema';

/**
 * 瓦片等待判定（纯函数在 capture_tile_wait.ts，独立模块避免测试导入拉起 Cesium 库）
 */
export { tileWaitDone } from './capture_tile_wait';
import { tileWaitDone } from './capture_tile_wait';
// 需求4：瓦片代理开关与直连 URL（与 Leaflet/MapLibre 三端共享，保证 Cesium 底图收敛代理）
import {
  TILE_PROXY_ENABLED,
  TILE_FALLBACK_ENABLED,
  browserDirectFallbackEnabled,
  SATELLITE_TILE_URL_DIRECT_LEAFLET,
} from '../../../utils/tile_fallback';
import { getRouteDecision } from '../../../utils/network_router';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

/** 拾取交互回调（点击选点 / Shift框选 / 要素信息卡） */
export interface CesiumPickCallbacks {
  /** 点击地面（未命中要素）→ [lat, lng] */
  onMapClick?: (latlng: [number, number]) => void;
  /** Shift+拖拽框选 → [minLng, minLat, maxLng, maxLat] */
  onBboxSelect?: (bbox: [number, number, number, number]) => void;
  /** 命中穴位/龙脉/标注等要素 → 信息卡数据（latlng 为拾取处地面坐标，供手动修正录入） */
  onFeaturePick?: (info: { title: string; detail?: string; latlng?: [number, number] }) => void;
}

export interface DragonPath3D {
  id: string;
  name: string;                    // 龙脉名称
  vertices: Array<{              // 三维坐标点
    longitude: number;            // 经度 (度)
    latitude: number;             // 纬度 (度)
    altitude: number;             // 海拔 (米)
  }>;
  starType: string;                // 九星类型
  quality: DragonQuality;          // 品质分级
}

type DragonQuality = '上格' | '中格' | '下格' | '辅弼';

export interface Palaces3D {
  id: string;
  palaceName: string;              // 宫位名称
  boundary: {                     // 多边形边界
    longitude: number;
    latitude: number;
    altitude?: number;            // 可选高程
  }[];
  flyStar?: {
    number: number;
    element: FiveElement;
  };
}

export type FiveElement = '金' | '木' | '水' | '火' | '土';

export interface StarMarkers3D {
  id: string;
  name: string;                    // 星曜名称
  position: {
    longitude: number;
    latitude: number;
    altitude: number;
  };
  intensity: number;               // 能量强度 0-100
}

export interface TerrainProfile {
  point1: {
    longitude: number;
    latitude: number;
  };
  point2: {
    longitude: number;
    latitude: number;
  };
  elevations: number[];            // 高程数组
  distances: number[];             // 距离数组
  slopeAngle: number[];            // 坡度角数组
}

// ═══════════════════════════════════════
// 主类定义
// ═══════════════════════════════════════

export class CesiumIntegrationEngine {
  private viewer: Cesium.Viewer | null = null;
  private dragons: Map<string, Cesium.Entity> = new Map();
  private palaces: Map<string, Cesium.Entity> = new Map();
  // 拾取交互与批量图元集合（标签/点走 Primitive，一次 draw call；信息弹卡保留 Entity）
  private pickHandler: Cesium.ScreenSpaceEventHandler | null = null;
  private labelCollection: Cesium.LabelCollection | null = null;
  private pointCollection: Cesium.PointPrimitiveCollection | null = null;
  private groundImageLayers: Cesium.ImageryLayer[] = [];
  private selectionRectEntity: Cesium.Entity | null = null;
  // R10-5.2：图层注册系统 — 按 layerKey 分组跟踪实体，支持独立显隐
  private layerEntities: Map<string, Set<Cesium.Entity>> = new Map();
  private layerLabelIndices: Map<string, number[]> = new Map();
  private layerPointIndices: Map<string, number[]> = new Map();
  private layerImageryIndices: Map<string, number[]> = new Map();
  
  constructor(container: string | HTMLElement, options?: { ionToken?: string }) {
    // 配置 Ion token（可选）：有 token 时启用全球地形与默认底图选择器
    if (options?.ionToken) {
      Cesium.Ion.defaultAccessToken = options.ionToken;
    }
    const hasIon = Boolean(options?.ionToken);

    try {
        this.viewer = new Cesium.Viewer(container, {
          baseLayerPicker: hasIon,
          animation: false,
          timeline: false,
          navigationHelpButton: true,
          sceneModePicker: true,
          geocoder: hasIon,
          // 拾取信息由自定义信息卡展示，禁用原生 InfoBox/选中指示器避免重复弹卡
          infoBox: false,
          selectionIndicator: false,
          // 防偶发自动刷新加固：requestRenderMode 场景静止时不持续重绘，显著降低 GPU/内存负载
          // （Cesium 3D 初始化峰值是浏览器标签崩溃自动恢复的主因）；相机/场景变化时仍自动渲染
          requestRenderMode: true,
          maximumRenderTimeChange: Number.POSITIVE_INFINITY,
          contextOptions: {
            webgl: {
              powerPreference: 'default',
              failIfMajorPerformanceCaveat: false,
              // 截图依赖：captureView 在 requestRenderMode 下任意时刻 toDataURL，
              // 不保留绘图缓冲会拿到被清空的帧（瓦片/标注/字体丢失的根因之一）
              preserveDrawingBuffer: true,
            },
          },
          // 始终使用 Esri 全球卫星影像作底图（经服务端代理），不依赖 Ion 底图服务——
          // 有 token 时 token 仅用于地形（createWorldTerrainAsync），底图不再请求 api.cesium.com，
          // 避免国内网络/防火墙环境 Ion 影像不可达导致 Viewer 构造抛异常整体黑屏
          // 需求4：瓦片服务端代理开启时走 /api/tiles/satellite 代理（客户端零直连）；
          // 代理 URL 用 {z}/{x}/{y}（列/行）顺序：路由为 :z/:x/:y.png，服务端按参数
          // x=列、y=行 构造 Esri tile/{z}/{y}/{x}，与 Cesium 的 {x}{y} 语义一致
          // 管理员 routeMode 控制（config.map.routeMode）：恒直连时直接用 Esri；否则恒代理/自动
          baseLayer: new Cesium.ImageryLayer(new Cesium.UrlTemplateImageryProvider({
            url: getRouteDecision('tiles').mode === 'direct'
              ? SATELLITE_TILE_URL_DIRECT_LEAFLET
              : '/api/tiles/satellite/{z}/{x}/{y}.png',
            credit: 'Esri World Imagery',
            maximumLevel: 19,
          })),
        });
    } catch (e: any) {
      console.warn('[Cesium] Viewer 初始化失败:', e?.message || e);
      this.viewer = null;
      throw new Error('Cesium Viewer 初始化失败: ' + (e?.message || e));
    }

    // 需求4：代理瓦片加载失败时运行期回退直连 Esri（仅代理模式下启用，只切换一次）。
    // 发布架构约束（客户端零直连）：运行期回退直连必须带 browserDirectFallbackEnabled()
    // 门禁（与 TerrainMap/Terrain3DView/门店布局对齐），发布模式（默认）下绝不切直连上游
    if (TILE_PROXY_ENABLED && TILE_FALLBACK_ENABLED && browserDirectFallbackEnabled()) {
      let tileFallbackDone = false;
      const onTileError = () => {
        if (tileFallbackDone) return;
        tileFallbackDone = true;
        try {
          const layers = this.viewer!.scene.imageryLayers;
          const old = layers.get(0);
          if (old) {
            // imageryProvider 只读：新增直连层占位并销毁旧代理层
            layers.addImageryProvider(new Cesium.UrlTemplateImageryProvider({
              url: SATELLITE_TILE_URL_DIRECT_LEAFLET,
              credit: 'Esri World Imagery',
              maximumLevel: 19,
            }), 0);
            layers.remove(old, true);
          }
        } catch {
          // 切换失败不阻塞后续流程
        }
      };
      const initial = this.viewer.scene.imageryLayers.get(0);
      if (initial) initial.imageryProvider.errorEvent.addEventListener(onTileError);
    }
    
    // 异步加载全球地形（需 Ion token；失败时保留椭球地形静默降级）
    Cesium.createWorldTerrainAsync().then(terrain => {
      // 销毁后不触碰 scene（引擎可能在地形解析完成前被销毁）
      if (!this.viewer || this.viewer.isDestroyed()) return;
      this.viewer.scene.terrainProvider = terrain;
    }).catch(() => {
      // 无全球地形时保持默认椭球面，卫星影像仍可用
    });

    // 防偶发自动刷新加固：WebGL context lost/restored 监听（浏览器 GPU 抖动时优雅降级，不触发崩溃恢复）
    try {
      const canvas = this.viewer.scene.canvas as HTMLCanvasElement;
      canvas.addEventListener('webglcontextlost', this.onContextLost, false);
      canvas.addEventListener('webglcontextrestored', this.onContextRestored, false);
    } catch { /* 场景初始化异常时跳过监听 */ }
    
    // 设置场景环境
    this.configureSceneEnvironment();
    
    // 启用大气层
    if (this.viewer.scene.skyAtmosphere) {
      this.viewer.scene.skyAtmosphere.show = true;
    }
  }
  
  /** 配置场景环境 */
  private configureSceneEnvironment(): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    const scene = viewer.scene;
    
    // 光照设置
    scene.globe.enableLighting = true;
    scene.screenSpaceCameraController.maximumZoomDistance = 20000000;
    
    // 雾效
    scene.fog.enabled = true;
    scene.fog.density = 0.0001;
  }
  
  /**
   * B5083 —— 删除死方法 `createTileMapStyle()`（**0 调用方**、恒返回 `undefined`、带一句过期的
   * 「TODO: 使用自定义地形瓦片服务」）。**全球地形早已实装**（`createWorldTerrainAsync()`，L205 一带），
   * 留着一个永远返回 undefined 的私有方法只会让下一个人以为"地形没接"（B4372「删了按钮 ≠ 删了图层」同族）。
   */
  
  /** 绘制龙脉 3D 路径 */
  drawDragonPath(path: DragonPath3D): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    const positions = path.vertices.map(v =>
      Cesium.Cartesian3.fromDegrees(v.longitude, v.latitude, v.altitude)
    );
    
    const entity = viewer.entities.add({
      polyline: {
        positions: positions,
        material: this.getDragonColor(path.quality),
        width: 5,
        clampToGround: false,
      },
      description: `龙脉: ${path.name} | 星体: ${path.starType} | 品质: ${path.quality}`,
    });
    
    this.dragons.set(path.id, entity);
  }
  
  /** 根据品质返回颜色 */
  private getDragonColor(quality: DragonQuality): Cesium.Color {
    switch (quality) {
      case '上格':
        return Cesium.Color.fromCssColorString('#FFD700').withAlpha(0.6);  // 金色
      case '中格':
        return Cesium.Color.fromCssColorString('#FFA500').withAlpha(0.6);  // 橙色
      case '下格':
        return Cesium.Color.fromCssColorString('#CD853F').withAlpha(0.6);  // 褐色
      default:
        return Cesium.Color.fromCssColorString('#90EE90').withAlpha(0.6);  // 浅绿
    }
  }
  
  /** 绘制宫位多边形 */
  drawPalace(palace: Palaces3D): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    const positions = palace.boundary.map(pt =>
      Cesium.Cartesian3.fromDegrees(pt.longitude, pt.latitude, pt.altitude || 0)
    );
    
    viewer.entities.add({
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy(positions),
        material: this.getPalaceColor(palace.palaceName).withAlpha(0.4),
        outline: true,
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 2,
      },
      label: {
        text: palace.palaceName,
        font: '14px sans-serif',
        fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cesium.Cartesian2(0, -20),
      },
      description: `宫位: ${palace.palaceName}${palace.flyStar ? ` | 飞星: ${palace.flyStar.number}(${palace.flyStar.element})` : ''}`,
    });
  }
  
  /** 获取宫位颜色 */
  private getPalaceColor(name: string): Cesium.Color {
    const colors: Record<string, string> = {
      命宫: '#FF6B6B',
      夫妻宫: '#4ECDC4',
      财帛宫: '#FFE66D',
      疾厄宫: '#95E1D3',
      官禄宫: '#F38181',
      迁移宫: '#AA96DA',
    };
    
    return Cesium.Color.fromCssColorString(colors[name] || '#A8DADC');
  }
  
  /** 添加星曜标记 */
  addStarMarker(marker: StarMarkers3D): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(
        marker.position.longitude,
        marker.position.latitude,
        marker.position.altitude
      ),
      point: {
        color: this.getStarColor(marker.intensity),
        pixelSize: Math.max(8, Math.min(20, marker.intensity / 5)),
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 2,
      },
      label: {
        text: marker.name,
        font: 'bold 12px sans-serif',
        fillColor: Cesium.Color.YELLOW,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cesium.Cartesian2(20, 0),
      },
      description: `星曜: ${marker.name} | 能量: ${marker.intensity}`,
    });
  }
  
  /** 根据能量强度返回颜色 */
  private getStarColor(intensity: number): Cesium.Color {
    if (intensity > 80) {
      return Cesium.Color.fromCssColorString('#FFD700').withAlpha(0.9);  // 金色
    } else if (intensity > 60) {
      return Cesium.Color.fromCssColorString('#FFA500').withAlpha(0.8);  // 橙色
    } else if (intensity > 40) {
      return Cesium.Color.fromCssColorString('#FFFF00').withAlpha(0.7);  // 黄色
    } else {
      return Cesium.Color.fromCssColorString('#00FF00').withAlpha(0.6);  // 绿色
    }
  }
  
  /** terrainProvider 是否可采样（EllipsoidTerrainProvider/无 availability 时 sampleTerrainMostDetailed 内部会崩） */
  private canSampleTerrain(viewer: Cesium.Viewer): boolean {
    const tp = viewer.scene.terrainProvider;
    if (!tp) return false;
    if (tp instanceof Cesium.EllipsoidTerrainProvider) return false;
    // CesiumTerrainProvider 必有 availability；其他 provider（如 fromWorldTerrain 的）应含 getLevelMaximumGeometricError
    if (typeof (tp as unknown as { availability?: unknown }).availability !== 'undefined') return true;
    if (typeof (tp as unknown as { getLevelMaximumGeometricError?: unknown }).getLevelMaximumGeometricError === 'function') return true;
    return false;
  }

  /** 生成地形剖面分析（真实高程：sampleTerrainMostDetailed 异步采样，失败降级零高程） */
  async generateTerrainProfile(point1: { lng: number; lat: number },
                               point2: { lng: number; lat: number }): Promise<TerrainProfile | null> {
    const viewer = this.safeViewer(); if (!viewer) return null;
    const numSamples = 100;
    const cartographics: Cesium.Cartographic[] = [];
    for (let i = 0; i <= numSamples; i++) {
      const t = i / numSamples;
      cartographics.push(Cesium.Cartographic.fromDegrees(
        point1.lng + (point2.lng - point1.lng) * t,
        point1.lat + (point2.lat - point1.lat) * t,
      ));
    }

    // 真实地形采样；无可靠 terrainProvider（EllipsoidTerrainProvider/无 availability）时跳过采样，
    // 保持 0 高程降级（sampleTerrainMostDetailed 内部在无可用地形时会崩 `ci.get`/`entities`）
    if (this.canSampleTerrain(viewer)) {
      try {
        await Cesium.sampleTerrainMostDetailed(viewer.terrainProvider, cartographics);
      } catch {
        // 采样失败，保持 height=0
      }
    }

    const elevations: number[] = [];
    const distances: number[] = [];
    const slopeAngles: number[] = [];
    let cumulativeDistance = 0;

    for (let i = 0; i <= numSamples; i++) {
      const c = cartographics[i];
      elevations.push(Number.isFinite(c.height) ? c.height : 0);

      if (i > 0) {
        const prev = cartographics[i - 1];
        const lat = Cesium.Math.toDegrees(c.latitude);
        const dlng = Cesium.Math.toDegrees(c.longitude - prev.longitude) * 111320 * Math.cos(lat * Math.PI / 180);
        const dlat = Cesium.Math.toDegrees(c.latitude - prev.latitude) * 110540;
        const dist = Math.sqrt(dlng * dlng + dlat * dlat);
        cumulativeDistance += dist;

        const verticalDiff = elevations[i] - elevations[i - 1];
        slopeAngles.push(dist > 0 ? Math.atan2(verticalDiff, dist) * 180 / Math.PI : 0);
      }
      distances.push(cumulativeDistance);
    }

    return {
      point1: { longitude: point1.lng, latitude: point1.lat },
      point2: { longitude: point2.lng, latitude: point2.lat },
      elevations,
      distances,
      slopeAngle: slopeAngles,
    };
  }
  
  /** 添加风水要素标注 */
  addFengShuiAnnotations(annotations: FSHAnnotation[]): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    annotations.forEach(annot => {
      viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(
          annot.position.longitude,
          annot.position.latitude,
          annot.position.altitude || 0
        ),
        label: {
          text: annot.text,
          font: `${annot.fontWeight || 'normal'} ${annot.fontSize || 14}px sans-serif`,
          fillColor: typeof annot.color === 'string' ? Cesium.Color.fromCssColorString(annot.color) : Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(0, -15),
        },
      });
    });
  }
  
  /** 导航到特定位置 */
  goToLocation(position: { longitude: number; latitude: number; altitude?: number; pitch?: number; heading?: number }): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    const alt = position.altitude || 1000;
    const headingDeg = position.heading ?? 0;
    const pitchDeg = position.pitch ?? -45;
    const headingRad = Cesium.Math.toRadians(headingDeg);
    const pitchRad = Cesium.Math.toRadians(pitchDeg);
    /**
     * B5690（复审 §06 跨视图对齐抓到的真问题）—— 相机原停在**目标正上方**（`fromDegrees(lng, lat, alt)`）
     * 再朝前（heading 0）俯 45° ⇒ 目标点落在画面**下方外**（实测投影 y=1560 > 画布 1000，
     * `inside=false`）：用户点穴后 Cesium "飞过去了"却看不到那个穴。
     * 修：按俯仰角把相机**后撤** `h = alt / tan(|pitch|)`，使目标位于画面中心。
     */
    const pitchAbs = Math.min(Math.PI * 0.49, Math.max(0.05, Math.abs(pitchRad)));
    const hDist = alt / Math.tan(pitchAbs);
    const latRad = Cesium.Math.toRadians(position.latitude);
    const cosLat = Math.max(0.01, Math.cos(latRad));
    const dLat = (-Math.cos(headingRad) * hDist) / 111320;
    const dLng = (-Math.sin(headingRad) * hDist) / (111320 * cosLat);
    const destination = Cesium.Cartesian3.fromDegrees(
      position.longitude + dLng,
      position.latitude + dLat,
      alt,
    );

    viewer.camera.flyTo({
      destination,
      orientation: {
        heading: headingRad,
        pitch: pitchRad,
        roll: 0,
      },
    });
  }
  
  /**
   * 视角截图（形峦多张输出）：flyTo 指定中心/高度/俯仰/朝向 → 等待飞行结束 → 等瓦片归零 → 强制渲染一帧 → 截图
   * @returns PNG dataURL（'data:image/png;base64,...'）；viewer 不可用时返回空串
   */
  async captureView(opts: {
    longitude: number;
    latitude: number;
    altitude?: number;
    pitch?: number;
    heading?: number;
    /** 等待飞行完成的最长时间（ms，默认 3500） */
    waitMs?: number;
  }): Promise<string> {
    const viewer = this.safeViewer(); if (!viewer) return '';
    const waitMs = opts.waitMs ?? 3500;
    const complete = new Promise<void>((resolve) => {
      let settled = false;
      const done = () => { if (!settled) { settled = true; resolve(); } };
      // 兜底：等待固定时长（flyTo 动画期间场景持续渲染）
      const timer = setTimeout(() => done(), waitMs);
      void timer;
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(opts.longitude, opts.latitude, opts.altitude ?? 1200),
        orientation: {
          heading: Cesium.Math.toRadians(opts.heading ?? 0),
          pitch: Cesium.Math.toRadians(opts.pitch ?? -45),
          roll: 0,
        },
        complete: () => { clearTimeout(timer); done(); },
        cancel: () => { clearTimeout(timer); done(); },
      });
    });
    await complete;
    // 等卫星底图+地形瓦片加载（flyTo 完成时新视角瓦片可能仍在拉取——用户实机：截图空白/半加载）。
    // 修复：原轮询 imageryLayers(i).pendingRequests 不在 Cesium 公开 API（恒 undefined→首轮 break，
    // 等待形同虚设）。改用公开属性 globe.tilesLoaded（影像+地形全就绪才 true）纯轮询归零（无事件
    // 监听器故无解绑泄漏），上限 10s 防挂死；个别瓦片持续失败时每次截图吃满 10s，可接受。
    try {
      const t0 = Date.now();
      while (!tileWaitDone(viewer.scene?.globe?.tilesLoaded, Date.now() - t0, 10000)) {
        await new Promise<void>((r) => setTimeout(r, 120));
      }
      // requestRenderMode 下强制渲染一帧，确保最新瓦片/实体进入绘图缓冲（preserveDrawingBuffer 已开）
      viewer.scene.requestRender();
    } catch { /* 等待失败不阻塞截图 */ }
    // 渲染请求后再等两帧确保线稿已随新视角绘制完成
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    return viewer.canvas.toDataURL('image/png');
  }

  /**
   * 获取当前相机视域地理范围（WGS84 经纬度 bbox）。
   * 用途：AI 影像辅助（vein-ridge）截图的真实足印——截图仅覆盖视域而非全分析 bbox，
   * 服务端把相对坐标映射到 bbox 时必须用此足印，否则脊线落点系统性错位。
   */
  getCameraViewRectangle(): [number, number, number, number] | null {
    const viewer = this.safeViewer(); if (!viewer) return null;
    try {
      const rect = viewer.camera.computeViewRectangle(viewer.scene.globe.ellipsoid);
      if (!rect) return null;
      const toDeg = Cesium.Math.toDegrees;
      return [toDeg(rect.west), toDeg(rect.south), toDeg(rect.east), toDeg(rect.north)];
    } catch {
      return null;
    }
  }
  
  // ═══════════════════════════════════════
  // 新增：罗盘叠加层
  // ═══════════════════════════════════════

  /** 添加罗盘叠加：以穴位为中心绘制24山方位线，始终面向相机，返回所有创建的 Entity */
  /**
   * V9 龙行动画：金色龙行标记沿主线路径滑行（SampledPositionProperty + 循环时钟）。
   * 视觉叙事——龙从太祖到穴的动态走势；注册到指定图层随开关显隐。
   */
  addRouteTraceAnimation(path: Array<[number, number]>, layerKey = '龙脉'): Cesium.Entity | null {
    const viewer = this.safeViewer(); if (!viewer) return null;
    if (!path || path.length < 2) return null;
    const positions = path.map(([lat, lng]) => Cesium.Cartesian3.fromDegrees(lng, lat, 0));
    const sp = new Cesium.SampledPositionProperty();
    const start = Cesium.JulianDate.now();
    const stop = Cesium.JulianDate.addSeconds(start, positions.length, new Cesium.JulianDate());
    for (let i = 0; i < positions.length; i++) {
      sp.addSample(
        Cesium.JulianDate.addSeconds(start, i, new Cesium.JulianDate()),
        positions[i],
      );
    }
    const entity = viewer.entities.add({
      position: sp,
      point: {
        pixelSize: 14,
        color: Cesium.Color.GOLD,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
      label: {
        text: '🐉 龙行',
        font: 'bold 11px sans-serif',
        fillColor: Cesium.Color.GOLD,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cesium.Cartesian2(0, -16),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    });
    this.addToLayer(layerKey, entity);
    // 循环时钟（不干扰用户相机操作；shouldAnimate 常开仅当动画存在——
    // P1-A3：动画实体隐藏/移除时须复位，避免 requestRenderMode 下持续全帧率渲染致卡顿发热）
    const clock = viewer.clock;
    clock.shouldAnimate = true;
    clock.startTime = start;
    clock.stopTime = stop;
    clock.currentTime = start;
    clock.clockRange = Cesium.ClockRange.LOOP_STOP;
    clock.multiplier = 25;
    // 动画结束后复位时钟（一次路径动画：每个点 1s，动画完结后停止出帧）
    const endAt = stop;
    const resetClock = () => {
      if (viewer.isDestroyed()) return;
      viewer.clock.shouldAnimate = false;
      viewer.clock.clockRange = Cesium.ClockRange.UNBOUNDED;
    };
    const tickListener = () => {
      if (Cesium.JulianDate.compare(viewer.clock.currentTime, endAt) >= 0) {
        viewer.clock.clockRange = Cesium.ClockRange.UNBOUNDED;
        viewer.clock.shouldAnimate = false;
        viewer.clock.onTick.removeEventListener(tickListener);
      }
    };
    viewer.clock.onTick.addEventListener(tickListener);
    (entity as Cesium.Entity & { _resetClock?: () => void })._resetClock = resetClock;
    return entity;
  }

  /** P1-A3：停止龙行滑行动画并复位时钟（随实体隐藏/移除调用，防持续出帧） */
  stopRouteTraceAnimation(entity?: Cesium.Entity | null): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    viewer.clock.shouldAnimate = false;
    viewer.clock.clockRange = Cesium.ClockRange.UNBOUNDED;
    // Entity 无 isDestroyed 类型（Cesium 定义在运行时）：用 Cesium.defined 检查 + 直接调用 _resetClock（安全可选链）
    if (entity) {
      (entity as Cesium.Entity & { _resetClock?: () => void })._resetClock?.();
    }
  }

  addCompassOverlay(center: { longitude: number; latitude: number; altitude?: number }, radius: number = 50, layerKey?: string): Cesium.Entity[] {
    const viewer = this.safeViewer(); if (!viewer) return [];
    const alt = center.altitude || 0.5;
    const centerCart = Cesium.Cartesian3.fromDegrees(center.longitude, center.latitude, alt);
    const entities: Cesium.Entity[] = [];
    
    // 24山方位名称
    const mountains24 = [
      '子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙',
      '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬',
    ];
    
    // 绘制24山界线从中心向外辐射
    for (let i = 0; i < 24; i++) {
      const angle = (i * 15) * Math.PI / 180; // 每山15度
      const endLng = center.longitude + (radius / 111320) * Math.sin(angle);
      const endLat = center.latitude + (radius / 110540) * Math.cos(angle);
      
      const lineEntity = viewer.entities.add({
        polyline: {
          positions: [
            centerCart,
            Cesium.Cartesian3.fromDegrees(endLng, endLat, alt),
          ],
          material: i % 3 === 0
            ? Cesium.Color.GOLD.withAlpha(0.8)   // 八卦主线（金色）
            : Cesium.Color.WHITE.withAlpha(0.4),  // 辅助线
          width: i % 3 === 0 ? 2 : 1,
          clampToGround: true,
        },
      });
      if (layerKey) this.addToLayer(layerKey, lineEntity);
      entities.push(lineEntity);
      
      // 在每条线终点添加方位名文字(Billboard始终面向相机)
      const labelLng = center.longitude + ((radius * 1.15) / 111320) * Math.sin(angle);
      const labelLat = center.latitude + ((radius * 1.15) / 110540) * Math.cos(angle);
      
      const labelEntity = viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(labelLng, labelLat, alt + 2),
        label: {
          text: mountains24[i],
          font: i % 3 === 0 ? 'bold 14px sans-serif' : '11px sans-serif',
          fillColor: i % 3 === 0 ? Cesium.Color.GOLD : Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(0, 0),
          scaleByDistance: new Cesium.NearFarScalar(50, 1.0, 2000, 0.3),
          // P2-A5：标签贴地（与 polyline clampToGround 一致）——地形加载成功且当地海拔
          // >2.5m 时无 heightReference 的标签会被埋入地表下方，与辐射线错位
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
      if (layerKey) this.addToLayer(layerKey, labelEntity);
      entities.push(labelEntity);
    }
    
    // 中心圆环 (用多段线模拟圆)
    const circlePositions: Cesium.Cartesian3[] = [];
    for (let deg = 0; deg <= 360; deg += 5) {
      const rad = deg * Math.PI / 180;
      const lng = center.longitude + (radius / 111320) * Math.sin(rad);
      const lat = center.latitude + (radius / 110540) * Math.cos(rad);
      circlePositions.push(Cesium.Cartesian3.fromDegrees(lng, lat, alt));
    }
    const circleEntity = viewer.entities.add({
      polyline: {
        positions: circlePositions,
        material: Cesium.Color.GOLD.withAlpha(0.6),
        width: 2,
        clampToGround: true,
      },
    });
    if (layerKey) this.addToLayer(layerKey, circleEntity);
    entities.push(circleEntity);
    return entities;
  }
  
  // ═══════════════════════════════════════
  // 新增：山形绘制
  // ═══════════════════════════════════════

  /** 绘制山形：用锥形表示山峰，颜色按五行映射 */
  drawMountainShape(position: { longitude: number; latitude: number; altitude: number },
                    wuxing: FiveElement, name: string, heightScale: number = 100, layerKey?: string): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    const colorMap: Record<FiveElement, string> = {
      '金': '#FFFFFF', '木': '#00FF00', '水': '#000080', '火': '#FF0000', '土': '#FFFF00',
    };
    const shapeMap: Record<FiveElement, string> = {
      '金': '圆形', '木': '直耸', '水': '波浪', '火': '尖锐', '土': '方正',
    };
    
    const color = Cesium.Color.fromCssColorString(colorMap[wuxing]).withAlpha(0.5);
    
    // 用圆锥/圆柱表示山峰
    const entity = viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(
        position.longitude, position.latitude, position.altitude + heightScale / 2
      ),
      cylinder: {
        length: heightScale,
        topRadius: wuxing === '火' ? 0 : (wuxing === '金' ? heightScale * 0.3 : heightScale * 0.15),
        bottomRadius: heightScale * 0.4,
        material: color,
        outline: true,
        outlineColor: Cesium.Color.fromCssColorString(colorMap[wuxing]).withAlpha(0.8),
      },
      label: {
        text: `${name}\n[${wuxing}行·${shapeMap[wuxing]}]`,
        font: 'bold 14px sans-serif',
        fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -20),
        scaleByDistance: new Cesium.NearFarScalar(100, 1.0, 30000, 0.4),
      },
      description: `山峰: ${name} | 五行: ${wuxing} | 形态: ${shapeMap[wuxing]}`,
    });
    if (layerKey) this.addToLayer(layerKey, entity);
  }
  
  // ═══════════════════════════════════════
  // 新增：星峰标注 (九星形体)
  // ═══════════════════════════════════════

  /** 九星星峰标注：贪狼=圆锥, 巨门=方柱, 禄存=鼓形 等 */
  addStarPeakMarker(position: { longitude: number; latitude: number; altitude: number },
                    starName: string, intensity: number = 70, layerKey?: string): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    const starShapes: Record<string, { topR: number; botR: number; color: string }> = {
      '贪狼': { topR: 0, botR: 30, color: '#228B22' },       // 尖锥(木)
      '巨门': { topR: 25, botR: 25, color: '#DAA520' },      // 方柱(土)
      '禄存': { topR: 35, botR: 20, color: '#DAA520' },      // 鼓形(土)
      '文曲': { topR: 15, botR: 40, color: '#000080' },      // 波形(水)
      '廉贞': { topR: 0, botR: 15, color: '#FF0000' },       // 尖火(火)
      '武曲': { topR: 20, botR: 20, color: '#C0C0C0' },      // 圆顶(金)
      '破军': { topR: 10, botR: 35, color: '#C0C0C0' },      // 碎形(金)
      '左辅': { topR: 18, botR: 22, color: '#DAA520' },      // 小圆(土)
      '右弼': { topR: 20, botR: 20, color: '#000080' },      // 隐形(水)
    };
    
    const shape = starShapes[starName] || { topR: 15, botR: 25, color: '#808080' };
    const height = 60 + intensity * 0.5;
    
    const entity = viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(
        position.longitude, position.latitude, position.altitude + height / 2
      ),
      cylinder: {
        length: height,
        topRadius: shape.topR,
        bottomRadius: shape.botR,
        material: Cesium.Color.fromCssColorString(shape.color).withAlpha(0.6),
        outline: true,
        outlineColor: Cesium.Color.WHITE.withAlpha(0.5),
      },
      label: {
        text: `${starName}星`,
        font: 'bold 13px sans-serif',
        fillColor: Cesium.Color.fromCssColorString(shape.color),
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -15),
        scaleByDistance: new Cesium.NearFarScalar(100, 1.0, 30000, 0.4),
      },
    });
    if (layerKey) this.addToLayer(layerKey, entity);
  }
  
  // ═══════════════════════════════════════
  // 新增：煞位标记
  // ═══════════════════════════════════════

  /** 添加煞位标记：红色箭头 + 扩散波纹动画 */
  addShaMarker(position: { longitude: number; latitude: number; altitude?: number },
               shaName: string, direction: number = 0): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    const alt = position.altitude || 5;
    const posCart = Cesium.Cartesian3.fromDegrees(position.longitude, position.latitude, alt);
    
    // 红色警告点
    viewer.entities.add({
      position: posCart,
      point: {
        color: Cesium.Color.RED.withAlpha(0.9),
        pixelSize: 16,
        outlineColor: Cesium.Color.DARKRED,
        outlineWidth: 3,
      },
      label: {
        text: `⚠ ${shaName}`,
        font: 'bold 14px sans-serif',
        fillColor: Cesium.Color.RED,
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 3,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cesium.Cartesian2(20, -10),
        scaleByDistance: new Cesium.NearFarScalar(50, 1.2, 3000, 0.4),
      },
      description: `煞位: ${shaName} | 方向: ${direction}°`,
    });
    
    // 扩散波纹：用多个半透明椭圆模拟
    for (let ring = 1; ring <= 3; ring++) {
      const ringRadius = ring * 8;
      viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(position.longitude, position.latitude, alt - 1),
        ellipse: {
          semiMajorAxis: ringRadius,
          semiMinorAxis: ringRadius,
          material: Cesium.Color.RED.withAlpha(0.3 / ring),
          outline: true,
          outlineColor: Cesium.Color.RED.withAlpha(0.6 / ring),
          height: alt - 1,
        },
      });
    }
    
    // 方向箭头线（指示煞来方向）
    const arrowLen = 30;
    const arrowRad = direction * Math.PI / 180;
    const arrowEndLng = position.longitude + (arrowLen / 111320) * Math.sin(arrowRad);
    const arrowEndLat = position.latitude + (arrowLen / 110540) * Math.cos(arrowRad);
    
    viewer.entities.add({
      polyline: {
        positions: [
          Cesium.Cartesian3.fromDegrees(arrowEndLng, arrowEndLat, alt),
          posCart,
        ],
        material: new Cesium.PolylineArrowMaterialProperty(Cesium.Color.RED),
        width: 8,
      },
    });
  }
  
  // ═══════════════════════════════════════
  // 新增：批量Billboard文字标注
  // ═══════════════════════════════════════

  /** 批量添加Billboard文字标注，始终面向相机，返回所有创建的 Entity */
  addBillboardLabels(labels: Array<{
    text: string;
    position: { longitude: number; latitude: number; altitude?: number };
    color?: string;
    scale?: number;
  }>, layerKey?: string): Cesium.Entity[] {
    const viewer = this.safeViewer(); if (!viewer) return [];
    const entities: Cesium.Entity[] = [];
    for (const lbl of labels) {
      const entity = viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(
          lbl.position.longitude, lbl.position.latitude, lbl.position.altitude || 10
        ),
        label: {
          text: lbl.text,
          // 16px + 放宽距离缩放曲线（原 13px + 60km→0.55 在 4-5km 总览高度缩到 ~7px 不可读——
          // 截图远视角标签可读性标定，developer_note 2026-08-29）
          font: '16px sans-serif',
          fillColor: lbl.color
            ? Cesium.Color.fromCssColorString(lbl.color)
            : Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          // 锚点贴地形表面（CLAMP_TO_GROUND）：旋转/平移视角时标签钉在地表固定位置，不随视角飘移；
          // disableDepthTestDistance 保证不被地形/山体遮挡，始终可见。
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          scaleByDistance: new Cesium.NearFarScalar(200, lbl.scale || 1.0, 90000, 0.5),
          pixelOffset: new Cesium.Cartesian2(0, -10),
        },
      });
      if (layerKey) this.addToLayer(layerKey, entity);
      entities.push(entity);
    }
    return entities;
  }
  
  /**
   * Chaikin 切角平滑（2 次迭代）：加密折线为圆滑曲线。输入 [lat,lng]，输出包含原有点。
   * 仅渲染层视觉平滑，不改变引擎抽稀结果（转折标记/链序列仍按原路径）。
   */
  private smoothPath3D(path: Array<[number, number]>, iterations = 2): Array<[number, number]> {
    let pts = path;
    for (let it = 0; it < iterations; it++) {
      if (pts.length < 3) break;
      const out: Array<[number, number]> = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [la1, ln1] = pts[i];
        const [la2, ln2] = pts[i + 1];
        out.push([la1 * 0.75 + la2 * 0.25, ln1 * 0.75 + ln2 * 0.25]);
        out.push([la1 * 0.25 + la2 * 0.75, ln1 * 0.25 + ln2 * 0.75]);
      }
      out.push(pts[pts.length - 1]);
      pts = out;
    }
    return pts;
  }

  /** 绘制贴地多边形（ClampToGround 半透明填充）：四象扇区/明堂聚气区等 */
  drawGroundPolygon(
    id: string,
    name: string,
    positions: Array<[number, number]>, // [lat, lng] 外环（自动闭合）
    options?: { fillColor?: string; fillOpacity?: number; outlineColor?: string; outlineWidth?: number; layerKey?: string }
  ): Cesium.Entity | null {
    const viewer = this.safeViewer(); if (!viewer) return null;
    if (positions.length < 3) return null;
    const cartesians = positions.map(([lat, lng]) => Cesium.Cartesian3.fromDegrees(lng, lat));
    const entity = viewer.entities.add({
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy(cartesians),
        material: Cesium.Color.fromCssColorString(options?.fillColor || '#4CAF50').withAlpha(options?.fillOpacity ?? 0.14),
        outline: options?.outlineColor != null,
        outlineColor: options?.outlineColor ? Cesium.Color.fromCssColorString(options.outlineColor).withAlpha(0.5) : undefined,
        outlineWidth: options?.outlineWidth ?? 1,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        perPositionHeight: false,
      },
      description: name,
    });
    if (options?.layerKey) this.addToLayer(options.layerKey, entity);
    return entity;
  }

  /** 绘制贴地椭圆（ClampToGround）：明堂范围/聚气区 */
  drawGroundEllipse(
    id: string,
    name: string,
    center: [number, number], // [lat, lng]
    radiusM: number,
    options?: { fillColor?: string; fillOpacity?: number; outlineColor?: string; layerKey?: string }
  ): Cesium.Entity | null {
    const viewer = this.safeViewer(); if (!viewer) return null;
    if (radiusM <= 0) return null;
    const entity = viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(center[1], center[0]),
      ellipse: {
        semiMajorAxis: radiusM,
        semiMinorAxis: radiusM,
        material: Cesium.Color.fromCssColorString(options?.fillColor || '#ffcc00').withAlpha(options?.fillOpacity ?? 0.16),
        outline: true,
        outlineColor: Cesium.Color.fromCssColorString(options?.outlineColor || '#ffcc00').withAlpha(0.5),
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      },
      description: name,
    });
    if (options?.layerKey) this.addToLayer(options.layerKey, entity);
    return entity;
  }

  /** 绘制贴地折线（固定像素宽度，缩放不变粗）：用于龙脉/水系叠加 */
  drawGroundPolyline(
    id: string,
    name: string,
    path: Array<[number, number]>, // [lat, lng]
    options?: { color?: string; width?: number; opacity?: number; layerKey?: string }
  ): Cesium.Entity | null {
    const viewer = this.safeViewer(); if (!viewer) return null;
    if (path.length < 2) return null;
    // 平滑为曲线（Chaikin ×2），避免抽稀后的折角直线
    const smooth = this.smoothPath3D(path, 2);
    const positions = smooth.map(([lat, lng]) => Cesium.Cartesian3.fromDegrees(lng, lat));
    const entity = viewer.entities.add({
      polyline: {
        positions,
        material: Cesium.Color.fromCssColorString(options?.color || '#e0452a').withAlpha(options?.opacity ?? 0.9),
        width: options?.width ?? 4, // 像素宽度，随缩放恒定
        clampToGround: true,
      },
      description: name,
    });
    this.dragons.set(id, entity);
    if (options?.layerKey) this.addToLayer(options.layerKey, entity);
    return entity;
  }

  // ═══════════════════════════════════════
  // 新增：寻龙主线 3D 立体绘制（与 2D 平面线不同，3D 用地形跟随 + 发光 + 方向箭头 + 垂直丝带）
  // ═══════════════════════════════════════

  /**
   * 等待全球地形就绪（createWorldTerrainAsync 异步加载）：轮询 scene.terrainProvider
   * 升级为 CesiumTerrainProvider；超时或失败保持椭球地形（后续采样 0 高程降级，不影响绘制）。
   */
  private async waitForTerrain(maxWaitMs = 8000): Promise<void> {
    const viewer = this.safeViewer(); if (!viewer) return;
    const start = Date.now();
    while (Date.now() - start < maxWaitMs) {
      if (viewer.isDestroyed()) return;
      const tp = viewer.scene.terrainProvider;
      // P1-A2：不再遇 Ellipsoid 立即返回——真实地形是异步加载的，初始 provider 就是椭球；
      // 轮询等待 CesiumTerrainProvider（带 availability）装好；超时才按“失败”返回（保持 0 高程降级）。
      // 注释说明：createWorldTerrainAsync 失败时 tp 恒为 EllipsoidTerrainProvider（无 availability），
      // 8s 轮询上限兜底，不影响后续绘制（samplePathHeights 失败保持 0 高程降级）。
      if (tp instanceof Cesium.EllipsoidTerrainProvider) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }
      if (tp && tp.availability) return;
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  /**
   * 沿路径采样真实地形高程（sampleTerrainMostDetailed；无地形/失败时保持 0 高程降级）
   */
  private async samplePathHeights(path: Array<[number, number]>, maxPoints = 60): Promise<Cesium.Cartographic[]> {
    const viewer = this.safeViewer(); if (!viewer) return [];
    // 点过多时均匀抽稀采样（性能保护），返回与原始 path 等长的插值高程
    const step = Math.max(1, Math.ceil(path.length / maxPoints));
    const sampleIdx: number[] = [];
    for (let i = 0; i < path.length; i += step) sampleIdx.push(i);
    if (sampleIdx[sampleIdx.length - 1] !== path.length - 1) sampleIdx.push(path.length - 1);
    const cartos = sampleIdx.map((i) => {
      const [lat, lng] = path[i];
      return Cesium.Cartographic.fromDegrees(lng, lat);
    });
    try {
      if (this.canSampleTerrain(viewer)) {
        await Cesium.sampleTerrainMostDetailed(viewer.terrainProvider, cartos);
      }
    } catch {
      cartos.forEach((c) => { c.height = 0; });
    }
    // 第 1 轮评审 SHOULD-FIX 6：单瓦片失败时对应高度保持 undefined → NaN 泄漏。
    // 采样点与插值均以 Number.isFinite 兜底（缺失补 0），避免折线顶点 NaN 整段不渲染
    const safeH = (v: number | undefined): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0);
    // 线性插值回全分辨率
    const full: Cesium.Cartographic[] = [];
    let si = 0;
    for (let i = 0; i < path.length; i++) {
      const [lat, lng] = path[i];
      const c0 = cartos[si];
      const c1 = cartos[Math.min(si + 1, cartos.length - 1)];
      const span = sampleIdx[Math.min(si + 1, sampleIdx.length - 1)] - sampleIdx[si] || 1;
      const frac = (i - sampleIdx[si]) / span;
      const h0 = safeH(c0.height);
      const h1 = safeH(c1.height);
      const h = h0 + (h1 - h0) * frac;
      full.push(Cesium.Cartographic.fromDegrees(lng, lat, safeH(h)));
      // 越过当前采样点索引时推进（保持 [lat,lng] 与 path 一致）
      if (i >= sampleIdx[Math.min(si + 1, sampleIdx.length - 1)] && si < sampleIdx.length - 2) si++;
    }
    return full;
  }

  /**
   * 寻龙主线 3D 绘制（异步：先采样地形再画）：
   * 1) 主线：单条 clampToGround 实色线（真贴地，任意视角不飘移；Cesium 贴地线仅支持纯色材质）
   * 2) 垂直丝带（PolylineVolume 龙脊墙，沿真实地形高度悬浮）—— 3D 专属立体叙事
   * 全部注册到指定图层（默认 '龙脉'），setLayerVisible 可整体显隐。
   *
   * v3（飘移修复）：移除原 +3m 发光/箭头叠加线（采样高度与贴地底衬错位 → 视角变化时
   * 视觉上"一条贴地、一条悬浮飘移"）。主线即底衬（宽 8 亮色），丝带基座贴地表采样高度。
   */
  async drawDragonRoute3D(
    id: string,
    name: string,
    path: Array<[number, number]>, // [lat, lng]
    options?: {
      accent?: string;        // 主线颜色（默认金色 #ffd700）
      width?: number;         // 主线像素宽（默认 8）
      ribbonWidth?: number;   // 丝带宽度 米（默认 10）
      ribbonHeight?: number;  // 丝带高度 米（默认 45）
      ribbonAlpha?: number;   // 丝带透明度（默认 0.22）
      showRibbon?: boolean;   // 是否绘制垂直丝带（默认 true）
      layerKey?: string;
      /** 额外注册图层（龙脉单脉调试：route 实体同时注册到 '龙脉:route'，供 veinHidden 独立显隐） */
      extraLayerKey?: string;
    }
  ): Promise<void> {
    if (!this.safeViewer()) return;
    if (path.length < 2) return;
    const accent = Cesium.Color.fromCssColorString(options?.accent || '#ffd700');
    const layerKey = options?.layerKey || '龙脉';
    // 0) 平滑为曲线（Chaikin ×2），避免抽稀后的折角直线（仅视觉，不改引擎结果）
    const smooth = this.smoothPath3D(path, 2);
    // 1) 等待地形就绪后采样高程（失败降级 0 高程，仍可绘制）
    await this.waitForTerrain();
    if (!this.safeViewer()) return; // await 期间 viewer 可能被销毁
    const cartos = await this.samplePathHeights(smooth);
    const viewer = this.safeViewer(); if (!viewer) return; // await 后重新获取（旧引用可能已销毁）
    // 2) 主线：单条 clampToGround 实色（宽 8 亮色）——真贴地，视角旋转/倾斜不飘移
    const positions = smooth.map(([lat, lng]) => Cesium.Cartesian3.fromDegrees(lng, lat));
    const line = viewer.entities.add({
      polyline: {
        positions,
        width: options?.width ?? 8,
        material: accent.withAlpha(0.9),
        clampToGround: true,
      },
      name,
      description: name,
    });
    this.addToLayer(layerKey, line);
    if (options?.extraLayerKey) this.addToLayer(options.extraLayerKey, line);
    this.dragons.set(id, line);
    // 3) 垂直丝带（龙脊墙）：沿地形高度悬浮的透明色带，3D 视角一眼识别龙脊立体走势。
    //    基座使用采样高度（贴地表），顶部 +h 米——与主线同轨迹，不产生"双线"错位。
    if (options?.showRibbon !== false) {
      const w = options?.ribbonWidth ?? 10;
      const h = options?.ribbonHeight ?? 45;
      const ribbonPositions = cartos.map((c) =>
        Cesium.Cartesian3.fromRadians(c.longitude, c.latitude, c.height),
      );
      const ribbon = viewer.entities.add({
        polylineVolume: {
          positions: ribbonPositions,
          shape: [
            new Cesium.Cartesian2(-w / 2, 0),
            new Cesium.Cartesian2(w / 2, 0),
            new Cesium.Cartesian2(w / 2, h),
            new Cesium.Cartesian2(-w / 2, h),
          ],
          material: accent.withAlpha(options?.ribbonAlpha ?? 0.22),
          outline: true,
          outlineColor: accent.withAlpha(0.55),
        },
      });
      this.addToLayer(layerKey, ribbon);
      if (options?.extraLayerKey) this.addToLayer(options.extraLayerKey, ribbon);
    }
  }

  /** 添加穴位标记（贴地金色点 + 标签），返回 Entity */
  addXueMarker(position: { latitude: number; longitude: number }, label: string, score?: number, layerKey?: string): Cesium.Entity | null {
    const viewer = this.safeViewer(); if (!viewer) return null;
    const entity = viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(position.longitude, position.latitude),
      point: {
        color: Cesium.Color.fromCssColorString('#FFD700'),
        pixelSize: 14,
        outlineColor: Cesium.Color.fromCssColorString('#7a2b18'),
        outlineWidth: 2,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      },
      label: {
        text: score != null ? `${label} ${Math.round(score)}分` : label,
        // 16px（原 13px）+ 曲线放宽：截图远视角标签可读性标定（developer_note 2026-08-29）
        font: 'bold 16px sans-serif',
        fillColor: Cesium.Color.GOLD,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cesium.Cartesian2(0, -18),
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        scaleByDistance: new Cesium.NearFarScalar(200, 1.0, 90000, 0.5),
      },
      description: `穴位: ${label}${score != null ? ` | 评分: ${Math.round(score)}` : ''}`,
    });
    if (layerKey) this.addToLayer(layerKey, entity);
    return entity;
  }

  // ═══════════════════════════════════════
  // 新增：拾取交互（点击选点 + Shift框选 + 要素信息卡）
  // ═══════════════════════════════════════

  /** 屏幕坐标 → 经纬度（优先 pickPosition 取地形高程，降级椭球面） */
  private screenToLatLng(screenPos: Cesium.Cartesian2): [number, number] | null {
    const viewer = this.safeViewer(); if (!viewer) return null;
    const scene = viewer.scene;
    let cartesian: Cesium.Cartesian3 | undefined;
    if (scene.pickPositionSupported) {
      try { cartesian = scene.pickPosition(screenPos); } catch { /* 深度纹理不可用 */ }
    }
    if (!cartesian) {
      const ray = viewer.camera.getPickRay(screenPos);
      cartesian = ray ? scene.globe.pick(ray, scene) : undefined;
    }
    if (!cartesian) {
      cartesian = viewer.camera.pickEllipsoid(screenPos, scene.globe.ellipsoid) ?? undefined;
    }
    if (!cartesian) return null;
    const carto = Cesium.Cartographic.fromCartesian(cartesian);
    return [Cesium.Math.toDegrees(carto.latitude), Cesium.Math.toDegrees(carto.longitude)];
  }

  /** 从拾取结果提取要素信息（Entity.description 或 Primitive.id 携带的 {fsTitle, fsDetail}） */
  private extractPickInfo(picked: any): { title: string; detail?: string } | null {
    if (!picked) return null;
    const pid = picked.id;
    // 批量 Primitive（label/point）携带的自定义 id 对象
    if (pid && typeof pid === 'object' && !(pid instanceof Cesium.Entity) && pid.fsTitle) {
      return { title: pid.fsTitle, detail: pid.fsDetail };
    }
    if (pid instanceof Cesium.Entity) {
      const desc = typeof pid.description?.getValue === 'function'
        ? pid.description.getValue(Cesium.JulianDate.now())
        : undefined;
      const title = (pid.label?.text as any)?.getValue?.(Cesium.JulianDate.now()) || pid.name || desc || '要素';
      if (!desc && !pid.name && !pid.label) return null; // 无信息的辅助图形（罗盘线等）不弹卡
      return { title: String(title), detail: desc ? String(desc) : undefined };
    }
    return null;
  }

  /** 启用拾取交互：左键点击选点/要素弹卡，Shift+拖拽框选 bbox */
  enablePicking(callbacks: CesiumPickCallbacks): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    this.disablePicking();
    const scene = viewer.scene;
    const handler = new Cesium.ScreenSpaceEventHandler(scene.canvas);
    this.pickHandler = handler;

    // ── 左键点击：先试要素拾取，未命中则取地面经纬度回调选点 ──
    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = scene.pick(movement.position);
      const info = this.extractPickInfo(picked);
      if (info) {
        // 附带拾取处地面坐标，供面板“修正此要素”写覆盖记录
        const featureLatlng = this.screenToLatLng(movement.position);
        callbacks.onFeaturePick?.({ ...info, latlng: featureLatlng ?? undefined });
        return;
      }
      const latlng = this.screenToLatLng(movement.position);
      if (latlng) callbacks.onMapClick?.(latlng);
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

    // ── Shift+拖拽框选：禁旋转，绘半透明 Rectangle，抬起回调 bbox ──
    let dragStart: [number, number] | null = null; // [lat, lng]
    let dragCurrent: [number, number] | null = null;
    const controller = scene.screenSpaceCameraController;

    const endDrag = (commit: boolean) => {
      controller.enableRotate = true;
      controller.enableTranslate = true;
      if (this.selectionRectEntity) {
        viewer.entities.remove(this.selectionRectEntity);
        this.selectionRectEntity = null;
      }
      if (commit && dragStart && dragCurrent) {
        const [lat1, lng1] = dragStart;
        const [lat2, lng2] = dragCurrent;
        // 防误触：框选过小（<约50m）视为无效
        if (Math.abs(lat1 - lat2) > 0.0005 || Math.abs(lng1 - lng2) > 0.0005) {
          callbacks.onBboxSelect?.([
            Math.min(lng1, lng2), Math.min(lat1, lat2),
            Math.max(lng1, lng2), Math.max(lat1, lat2),
          ]);
        }
      }
      dragStart = null;
      dragCurrent = null;
    };

    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const latlng = this.screenToLatLng(movement.position);
      if (!latlng) return;
      dragStart = latlng;
      dragCurrent = latlng;
      controller.enableRotate = false;
      controller.enableTranslate = false;
      // 动态 Rectangle：CallbackProperty 跟随鼠标更新
      this.selectionRectEntity = viewer.entities.add({
        rectangle: {
          coordinates: new Cesium.CallbackProperty(() => {
            if (!dragStart || !dragCurrent) return undefined;
            return Cesium.Rectangle.fromDegrees(
              Math.min(dragStart[1], dragCurrent[1]), Math.min(dragStart[0], dragCurrent[0]),
              Math.max(dragStart[1], dragCurrent[1]), Math.max(dragStart[0], dragCurrent[0]),
            );
          }, false),
          material: Cesium.Color.CYAN.withAlpha(0.2),
          classificationType: Cesium.ClassificationType.BOTH,
        },
      });
      // 第 1 轮评审 SHOULD-FIX 3：requestRenderMode 下框选矩形需显式请求渲染
      if (viewer?.scene && !viewer.isDestroyed()) viewer.scene.requestRender();
    }, Cesium.ScreenSpaceEventType.LEFT_DOWN, Cesium.KeyboardEventModifier.SHIFT);

    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.MotionEvent) => {
      if (!dragStart) return;
      const latlng = this.screenToLatLng(movement.endPosition);
      if (latlng) {
        dragCurrent = latlng;
        // 第 1 轮评审 SHOULD-FIX 3：拖拽中矩形实时跟随
        if (viewer?.scene && !viewer.isDestroyed()) viewer.scene.requestRender();
      }
    }, Cesium.ScreenSpaceEventType.MOUSE_MOVE, Cesium.KeyboardEventModifier.SHIFT);

    handler.setInputAction(() => endDrag(true), Cesium.ScreenSpaceEventType.LEFT_UP, Cesium.KeyboardEventModifier.SHIFT);
    // 松开 Shift 后抬起鼠标也要收尾（提交已框选范围）
    handler.setInputAction(() => { if (dragStart) endDrag(true); }, Cesium.ScreenSpaceEventType.LEFT_UP);
  }

  /** 关闭拾取交互并恢复相机控制 */
  disablePicking(): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    if (this.pickHandler) {
      this.pickHandler.destroy();
      this.pickHandler = null;
    }
    const controller = viewer.scene.screenSpaceCameraController;
    controller.enableRotate = true;
    controller.enableTranslate = true;
    if (this.selectionRectEntity) {
      viewer.entities.remove(this.selectionRectEntity);
      this.selectionRectEntity = null;
    }
  }

  // ═══════════════════════════════════════
  // 新增：统一 MapAnnotation 渲染（四象/明堂/水口/朝案/坐向轴/流年煞方…）
  // ═══════════════════════════════════════

  /** 批量标签/点集合（Primitive，懒创建） */
  private ensureCollections(): { labels: Cesium.LabelCollection; points: Cesium.PointPrimitiveCollection } {
    const viewer = this.safeViewer(); if (!viewer) return { labels: null as any, points: null as any };
    if (!this.labelCollection) {
      // CLAMP_TO_GROUND 高度参考要求集合持有 scene 引用，否则运行时抛错
      this.labelCollection = viewer.scene.primitives.add(new Cesium.LabelCollection({ scene: viewer.scene }));
    }
    if (!this.pointCollection) {
      this.pointCollection = viewer.scene.primitives.add(new Cesium.PointPrimitiveCollection());
    }
    return { labels: this.labelCollection!, points: this.pointCollection! };
  }

  /** 扇形边界点（角度：正北0°顺时针，与 MapAnnotation sector 一致） */
  private sectorPositions(center: [number, number], radiusMeters: number, startAngle: number, endAngle: number): Cesium.Cartesian3[] {
    const [lat, lng] = center;
    let span = endAngle - startAngle;
    if (span <= 0) span += 360;
    const steps = Math.max(8, Math.ceil(span / 6));
    const pts: Cesium.Cartesian3[] = [Cesium.Cartesian3.fromDegrees(lng, lat)];
    for (let i = 0; i <= steps; i++) {
      const ang = (startAngle + (span * i) / steps) * Math.PI / 180;
      const dLat = (radiusMeters * Math.cos(ang)) / 111320;
      const dLng = (radiusMeters * Math.sin(ang)) / (111320 * Math.cos(lat * Math.PI / 180));
      pts.push(Cesium.Cartesian3.fromDegrees(lng + dLng, lat + dLat));
    }
    return pts;
  }

  /** 统一渲染 MapAnnotation 集：面状贴地 Entity，点/标签走 Primitive 集合 */
  drawAnnotations(annotations: MapAnnotation[]): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    const { labels, points } = this.ensureCollections();
    // 清空旧标注（每次全量重绘——增量 add 会导致旧标注残留+新标注叠加→混乱/消失）
    labels.removeAll();
    points.removeAll();
    // 标注注册到「标注」图层（卫星3D 也可用图层开关控制——用户反馈虚线无法开关）
    // 移除旧索引（全量重绘：索引基于集合长度，重绘后必须重注册）
    this.layerLabelIndices.delete('标注');
    this.layerPointIndices.delete('标注');
    const addLabel = (position: Cesium.Cartesian3, text: string, color: Cesium.Color, anno: MapAnnotation, fontSize = 16) => {
      const idx = labels.length; // removeAll 后从 0 计数，add 前 length 即新 label 索引
      labels.add({
        position,
        text,
        font: `bold ${fontSize}px sans-serif`,
        fillColor: color,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cesium.Cartesian2(0, -14),
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        scaleByDistance: new Cesium.NearFarScalar(300, 1.0, 60000, 0.5),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        id: { fsTitle: anno.label || anno.id, fsDetail: anno.detail },
      });
      this.registerLayerLabel('标注', idx);
    };

    for (const anno of annotations) {
      // 第 1 轮评审 SHOULD-FIX 12：四象扇区由 3D 评分色贴地 polygon（四象图层开关控制）承担，
      // 过滤 four-symbols 扇区标注，避免同屏两圈四象范围
      if (anno.category === 'four-symbols' && anno.geometry.kind === 'sector') continue;
      const style = resolveAnnotationStyle(anno);
      const color = Cesium.Color.fromCssColorString(style.color);
      const fillColor = Cesium.Color.fromCssColorString(style.fillColor || style.color)
        .withAlpha(Math.min(0.3, (style.fillOpacity ?? 0.12) * 2)); // 卫星底图上适当提亮
      const dashed = Boolean(style.dashArray);
      const lineMaterial = dashed
        ? new Cesium.PolylineDashMaterialProperty({ color: color.withAlpha(style.opacity ?? 0.9) })
        : color.withAlpha(style.opacity ?? 0.9);
      const g = anno.geometry;

      switch (g.kind) {
        case 'point': {
          const pIdx = points.length;
          points.add({
            position: Cesium.Cartesian3.fromDegrees(g.position[1], g.position[0]),
            color: color.withAlpha(0.95),
            pixelSize: 10,
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 2,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
            id: { fsTitle: anno.label || anno.id, fsDetail: anno.detail },
          });
          this.registerLayerPoint('标注', pIdx);
          if (anno.label) {
            addLabel(Cesium.Cartesian3.fromDegrees(g.position[1], g.position[0]), `${style.symbol ? style.symbol + ' ' : ''}${anno.label}`, color, anno, style.fontSize);
          }
          break;
        }
        case 'label': {
          if (anno.label) {
            addLabel(Cesium.Cartesian3.fromDegrees(g.position[1], g.position[0]), anno.label, color, anno, style.fontSize);
          }
          break;
        }
        case 'line': {
          const ent = viewer.entities.add({
            polyline: {
              positions: [
                Cesium.Cartesian3.fromDegrees(g.from[1], g.from[0]),
                Cesium.Cartesian3.fromDegrees(g.to[1], g.to[0]),
              ],
              material: lineMaterial,
              width: style.weight ?? 2,
              clampToGround: true,
            },
            name: anno.label,
            description: anno.detail,
          });
          this.addToLayer('标注', ent);
          break;
        }
        case 'polyline':
        case 'arrow': {
          const positions = g.path.map(([la, ln]) => Cesium.Cartesian3.fromDegrees(ln, la));
          const ent = viewer.entities.add({
            polyline: {
              positions,
              material: g.kind === 'arrow'
                ? new Cesium.PolylineArrowMaterialProperty(color.withAlpha(0.9))
                : lineMaterial,
              width: g.kind === 'arrow' ? Math.max(8, (style.weight ?? 2) * 4) : (style.weight ?? 2),
              clampToGround: true,
            },
            name: anno.label,
            description: anno.detail,
          });
          this.addToLayer('标注', ent);
          if (anno.label && positions.length > 0) {
            addLabel(positions[Math.floor(positions.length / 2)], anno.label, color, anno, style.fontSize);
          }
          break;
        }
        case 'circle': {
          const ent = viewer.entities.add({
            position: Cesium.Cartesian3.fromDegrees(g.center[1], g.center[0]),
            ellipse: {
              semiMajorAxis: g.radiusMeters,
              semiMinorAxis: g.radiusMeters,
              material: fillColor,
              outline: false,
              classificationType: Cesium.ClassificationType.BOTH,
            },
            name: anno.label,
            description: anno.detail,
          });
          this.addToLayer('标注', ent);
          if (anno.label) {
            addLabel(Cesium.Cartesian3.fromDegrees(g.center[1], g.center[0]), anno.label, color, anno, style.fontSize);
          }
          break;
        }
        case 'sector': {
          const positions = this.sectorPositions(g.center, g.radiusMeters, g.startAngle, g.endAngle);
          const ent = viewer.entities.add({
            polygon: {
              hierarchy: new Cesium.PolygonHierarchy(positions),
              material: fillColor,
              classificationType: Cesium.ClassificationType.BOTH,
            },
            name: anno.label,
            description: anno.detail,
          });
          this.addToLayer('标注', ent);
          if (anno.label) {
            // 标签放扇形弧中点
            const mid = positions[Math.ceil(positions.length / 2)];
            addLabel(mid, anno.label, color, anno, style.fontSize);
          }
          break;
        }
        case 'polygon': {
          const positions = g.path.map(([la, ln]) => Cesium.Cartesian3.fromDegrees(ln, la));
          const ent = viewer.entities.add({
            polygon: {
              hierarchy: new Cesium.PolygonHierarchy(positions),
              material: fillColor,
              classificationType: Cesium.ClassificationType.BOTH,
            },
            name: anno.label,
            description: anno.detail,
          });
          this.addToLayer('标注', ent);
          if (anno.label && positions.length > 0) {
            addLabel(positions[0], anno.label, color, anno, style.fontSize);
          }
          break;
        }
        case 'rect': {
          const [[south, west], [north, east]] = g.bounds;
          viewer.entities.add({
            rectangle: {
              coordinates: Cesium.Rectangle.fromDegrees(west, south, east, north),
              material: fillColor,
              classificationType: Cesium.ClassificationType.BOTH,
            },
            name: anno.label,
            description: anno.detail,
          });
          break;
        }
      }
    }
  }

  /** 过峡标记：龙脉束气之处，点 + 标签（Primitive 集合），返回 label/point 索引对 */
  addGorgeMarkers(gorges: Array<{ position: [number, number]; label?: string; detail?: string }>, layerKey?: string): { labelIdx: number; pointIdx: number }[] {
    const viewer = this.safeViewer();
    if (!viewer) return [];
    const { labels, points } = this.ensureCollections();
    const result: { labelIdx: number; pointIdx: number }[] = [];
    for (const gorge of gorges) {
      const pos = Cesium.Cartesian3.fromDegrees(gorge.position[1], gorge.position[0]);
      const ptIdx = points.length;
      points.add({
        position: pos,
        color: Cesium.Color.fromCssColorString('#f59e0b').withAlpha(0.95),
        pixelSize: 11,
        outlineColor: Cesium.Color.fromCssColorString('#7c2d12'),
        outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        id: { fsTitle: gorge.label || '过峡', fsDetail: gorge.detail },
      });
      const lbIdx = labels.length;
      labels.add({
        position: pos,
        text: gorge.label || '⏳ 过峡',
        font: 'bold 16px sans-serif',
        fillColor: Cesium.Color.fromCssColorString('#fbbf24'),
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cesium.Cartesian2(0, -14),
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        scaleByDistance: new Cesium.NearFarScalar(300, 1.0, 60000, 0.5),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        id: { fsTitle: gorge.label || '过峡', fsDetail: gorge.detail },
      });
      if (layerKey) {
        this.registerLayerPoint(layerKey, ptIdx);
        this.registerLayerLabel(layerKey, lbIdx);
      }
      result.push({ labelIdx: lbIdx, pointIdx: ptIdx });
    }
    return result;
  }

  /** 贴地图像叠加（穴场热力等）：dataURL + 地理范围 [minLng,minLat,maxLng,maxLat]，返回 imagery 层索引 */
  async addGroundImage(dataUrl: string, bounds: [number, number, number, number], layerKey?: string): Promise<number | null> {
    const viewer = this.safeViewer(); if (!viewer) return null;
    // Cesium 1.104+ 构造器强制要求 tileWidth/tileHeight，fromUrl 会自动读图像尺寸
    const provider = await Cesium.SingleTileImageryProvider.fromUrl(dataUrl, {
      rectangle: Cesium.Rectangle.fromDegrees(bounds[0], bounds[1], bounds[2], bounds[3]),
    });
    if (viewer.isDestroyed()) return null;
    const layer = viewer.imageryLayers.addImageryProvider(provider);
    layer.alpha = 1; // 透明度已烘培进像素
    const idx = this.groundImageLayers.length;
    this.groundImageLayers.push(layer);
    if (layerKey) this.registerLayerImagery(layerKey, idx);
    return idx;
  }

  /** 单点地形高程采样（无地形提供者时返回 0） */
  async sampleHeight(lng: number, lat: number): Promise<number> {
    const viewer = this.safeViewer(); if (!viewer) return 0;
    if (!this.canSampleTerrain(viewer)) return 0;
    try {
      const [c] = await Cesium.sampleTerrainMostDetailed(
        viewer.terrainProvider,
        [Cesium.Cartographic.fromDegrees(lng, lat)],
      );
      return Number.isFinite(c.height) ? c.height : 0;
    } catch {
      return 0;
    }
  }

  // ═══════════════════════════════════════
  // R10-5.2：图层注册与显隐控制
  // ═══════════════════════════════════════

  /** 将 Entity 注册到指定图层（用于 setLayerVisible 批量显隐） */
  addToLayer(layerKey: string, entity: Cesium.Entity): void {
    if (!this.layerEntities.has(layerKey)) this.layerEntities.set(layerKey, new Set());
    this.layerEntities.get(layerKey)!.add(entity);
  }

  /** 将 labelCollection 中的索引注册到图层 */
  registerLayerLabel(layerKey: string, index: number): void {
    if (!this.layerLabelIndices.has(layerKey)) this.layerLabelIndices.set(layerKey, []);
    this.layerLabelIndices.get(layerKey)!.push(index);
  }

  /** 将 pointCollection 中的索引注册到图层 */
  registerLayerPoint(layerKey: string, index: number): void {
    if (!this.layerPointIndices.has(layerKey)) this.layerPointIndices.set(layerKey, []);
    this.layerPointIndices.get(layerKey)!.push(index);
  }

  /** 将 groundImageLayers 中的索引注册到图层 */
  registerLayerImagery(layerKey: string, index: number): void {
    if (!this.layerImageryIndices.has(layerKey)) this.layerImageryIndices.set(layerKey, []);
    this.layerImageryIndices.get(layerKey)!.push(index);
  }

  /** 设置图层可见性（影响该图层所有 Entity、Label、Point、Imagery 图元） */
  setLayerVisible(layerKey: string, visible: boolean): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    // Entity 层
    const entities = this.layerEntities.get(layerKey);
    if (entities) {
      for (const e of entities) {
        e.show = visible;
        // 子实体（如 label/point 作为 entity 属性）由 Entity.show 自动控制
      }
    }
    // Label 集合
    const labelIdxs = this.layerLabelIndices.get(layerKey);
    if (labelIdxs && this.labelCollection) {
      for (const idx of labelIdxs) {
        const lbl = this.labelCollection.get(idx);
        if (lbl) lbl.show = visible;
      }
    }
    // Point 集合
    const pointIdxs = this.layerPointIndices.get(layerKey);
    if (pointIdxs && this.pointCollection) {
      for (const idx of pointIdxs) {
        const pt = this.pointCollection.get(idx);
        if (pt) pt.show = visible;
      }
    }
    // Imagery 层
    const imgIdxs = this.layerImageryIndices.get(layerKey);
    if (imgIdxs) {
      for (const idx of imgIdxs) {
        const layer = this.groundImageLayers[idx];
        if (layer) layer.show = visible;
      }
    }
    // 第 1 轮评审 SHOULD-FIX 3：requestRenderMode 下实体 show 变化不触发渲染，
    // 图层开关需显式请求重绘（否则静态场景开关无视觉变化）
    if (viewer?.scene && !viewer.isDestroyed()) {
      viewer.scene.requestRender();
    }
  }

  /** 清空所有实体 */
  clearAll(): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    viewer.entities.removeAll();
    this.dragons.clear();
    this.palaces.clear();
    this.selectionRectEntity = null;
    this.labelCollection?.removeAll();
    this.pointCollection?.removeAll();
    for (const layer of this.groundImageLayers) {
      try { viewer.imageryLayers.remove(layer, true); } catch { /* 已移除 */ }
    }
    this.groundImageLayers = [];
    this.layerEntities.clear();
    this.layerLabelIndices.clear();
    this.layerPointIndices.clear();
    this.layerImageryIndices.clear();
  }

  /** 安全获取 viewer：未初始化或已销毁返回 null（调用方安全降级） */
  private safeViewer(): Cesium.Viewer | null {
    if (!this.viewer || this.viewer.isDestroyed()) {
      return null;
    }
    return this.viewer;
  }

  /** 销毁实例：清理拾取交互、context lost 监听与 viewer */
  /**
   * B5689（复审 §06 跨视图对齐）—— 某经纬度在 Cesium 画布上的屏幕坐标（只读；探针用）。
   * 返回 `{x,y,inside}`：`inside=false` 表示在视口外/背面（此时不该点）。
   */
  projectToScreen(lat: number, lng: number): { x: number; y: number; inside: boolean } | null {
    const viewer = this.safeViewer();
    if (!viewer) return null;
    try {
      const cartesian = Cesium.Cartesian3.fromDegrees(lng, lat, 0);
      const pt = viewer.scene.cartesianToCanvasCoordinates(cartesian);
      if (!pt) return { x: -1, y: -1, inside: false };
      const el = viewer.scene.canvas;
      const w = el.clientWidth || el.width;
      const h = el.clientHeight || el.height;
      return { x: Math.round(pt.x), y: Math.round(pt.y), inside: pt.x >= 0 && pt.y >= 0 && pt.x <= w && pt.y <= h };
    } catch {
      return null;
    }
  }

  /**
   * B5685（复审 §06 五视图运行时矩阵）—— **Cesium 实体/图元按图层计数**（只读，探针用）。
   * 返回每层的 entities/labels/points 数 + 合计；不触发渲染。
   */
  getLayerDebugStats(): {
    layers: Record<string, { entities: number; labels: number; points: number }>;
    totalEntities: number;
    totalLabels: number;
    totalPoints: number;
    /** viewer.entities 总数（含未在 layerEntities 登记的） */
    viewerEntities: number;
  } {
    const layers: Record<string, { entities: number; labels: number; points: number }> = {};
    for (const [k, set] of this.layerEntities) {
      const cur = (layers[k] ??= { entities: 0, labels: 0, points: 0 });
      cur.entities = set.size;
    }
    for (const [k, idx] of this.layerLabelIndices) {
      const cur = (layers[k] ??= { entities: 0, labels: 0, points: 0 });
      cur.labels = idx.length;
    }
    for (const [k, idx] of this.layerPointIndices) {
      const cur = (layers[k] ??= { entities: 0, labels: 0, points: 0 });
      cur.points = idx.length;
    }
    const sum = (f: 'entities' | 'labels' | 'points') => Object.values(layers).reduce((a, v) => a + v[f], 0);
    /** B5687：viewer 里的实体总数（含未在 layerEntities 登记的绘制） */
    let viewerEntities = 0;
    try { viewerEntities = this.viewer?.entities?.values?.length ?? 0; } catch { viewerEntities = 0; }
    return { layers, totalEntities: sum('entities'), totalLabels: sum('labels'), totalPoints: sum('points'), viewerEntities };
  }

  destroy(): void {
    const viewer = this.safeViewer(); if (!viewer) return;
    this.disablePicking();
    try {
      // 显式移除 context lost 监听（避免已销毁引擎的 canvas 回调残留）
      const canvas = viewer?.scene?.canvas as HTMLCanvasElement | undefined;
      if (canvas) {
        canvas.removeEventListener('webglcontextlost', this.onContextLost);
        canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
      }
    } catch { /* 场景已部分销毁 */ }
    try {
      viewer.destroy();
    } catch { /* 重复销毁安全 */ }
  }

  /** WebGL context lost 兜底：记录日志并提示（浏览器自动恢复后 Cesium 自行重绘，不崩溃页面） */
  private onContextLost = (e: Event): void => {
    e.preventDefault();
    console.warn('[Cesium] WebGL context lost，等待浏览器恢复…');
  };

  private onContextRestored = (): void => {
    const viewer = this.safeViewer(); if (!viewer) return;
    logger.debug('cesium', '[Cesium] WebGL context 已恢复');
    viewer.scene.requestRender?.();
  };
}

interface FSHAnnotation {
  text: string;
  position: {
    longitude: number;
    latitude: number;
    altitude?: number;
  };
  fontWeight?: string;
  fontSize?: number;
  color?: string;
}
