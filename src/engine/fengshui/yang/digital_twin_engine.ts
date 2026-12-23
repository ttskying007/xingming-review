/**
 * 数字孪生 3D 引擎 v1.0
 *
 * 基于 Three.js 实现室内风水 3D 可视化：
 * 1. 从 FloorPlan 数据自动生成 3D 场景（墙体/门/窗）
 * 2. 风场动画叠加（粒子系统）
 * 3. 采光热力图叠加（UV mapping）
 * 4. 九星能量球浮动
 * 5. 罗盘叠加（地面透明贴图）
 * 6. 第一人称漫游（OrbitControls + PointerLock）
 *
 * 架构位置：src/engine/fengshui/yang/digital_twin_engine.ts
 */

// @ts-ignore - three.js 需安装：npm install three @types/three
import * as THREE from 'three';
// @ts-ignore
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import type { FloorPlan, FloorPlanRoom } from './floorplan_models';
import type { QiFlowPath, TaijiField, QiFlowResult } from './qi_flow_physics';
import { type ShaMarker3D, type ShaMarkersConfig, generateShaMarkers, renderShaMarkersToGroup } from './sha_markers_3d';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface DigitalTwinConfig {
  containerId: string;
  floorPlan: FloorPlan;
  wallHeight?: number;       // 墙高(米) 默认2.8
  scale?: number;            // 像素到米的换算 默认0.01
}

export interface WindFieldData {
  grid: Array<{ x: number; y: number; vx: number; vy: number; speed: number }>;
  width: number;
  height: number;
}

export interface LightFieldData {
  grid: number[][];          // 3x3九宫采光值 0-100
}

export interface StarEnergyData {
  palaces: Array<{
    id: number;
    x: number; y: number;
    star: number;
    element: string;
    intensity: number;      // 0-100
  }>;
}

export type LayerType = 'wind' | 'light' | 'stars' | 'compass' | 'furniture' | 'qiflow' | 'taiji' | 'sha';

// ═══════════════════════════════════════
// 五行颜色映射
// ═══════════════════════════════════════

const WUXING_COLOR: Record<string, number> = {
  '金': 0xFFFFFF, '木': 0x00FF00, '水': 0x0000FF, '火': 0xFF0000, '土': 0xFFFF00,
};

const STAR_ELEMENT: Record<number, string> = {
  1: '水', 2: '土', 3: '木', 4: '木', 5: '土', 6: '金', 7: '金', 8: '土', 9: '火',
};

// ═══════════════════════════════════════
// 主类
// ═══════════════════════════════════════

export class DigitalTwinEngine {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private animationId: number = 0;
  
  private config: Required<DigitalTwinConfig>;
  private layers: Map<LayerType, THREE.Group> = new Map();
  private windParticles: THREE.Points | null = null;
  private windPositions: Float32Array | null = null;
  private windVelocities: Float32Array | null = null;
  private windCurves: THREE.Mesh[] = []; // 风曲线管道
  private windCurveProgress: number[] = []; // 风曲线动画进度
  private qiFlowLines: THREE.Group | null = null;
  private qiFlowProgress: number[] = []; // 每条流线的动画进度
  private qiTubes: THREE.Mesh[] = []; // 气流弯曲管道
  /** 沿曲线运动的气流粒子（贴壁而行/拾阶而上/遇水消散） */
  private qiCurveParticles: Array<{
    points: THREE.Points;
    curve: THREE.CatmullRomCurve3;
    progress: Float32Array;
    speeds: Float32Array;
    dissipate: boolean; // 路径末端消散（遇水止）
  }> = [];
  /** 太极场双层粒子：70%绕椭圆回旋 + 30%沿出口离开 */
  private taijiParticles: Array<{
    points: THREE.Points;
    center: THREE.Vector3;
    radiusX: number;
    radiusZ: number;
    angles: Float32Array;
    angularSpeeds: Float32Array;
    escape: Uint8Array; // 1=流出粒子
    escapeT: Float32Array; // 流出进度 0~1
  }> = [];
  private lightRays: THREE.Mesh[] = []; // 光线直线柱
  private lightRayPhase: number = 0; // 光线动画相位

  // ─── 性能守护（防卡死） ───
  private paused = false;
  private visibilityHandler: (() => void) | null = null;
  /** FPS 滚动采样 → 低帧率自动降级（移植自 yin_terrain_3d_engine） */
  private lastFrameTime = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  /** 质量级别：2=全特效 1=关阴影 0=最低（半分辨率+跳帧动画） */
  private qualityLevel = 2;
  private frameSkip = 0;
  
  /** B2647：实机探针只读入口（__true3dDebug 用）——八图层 Group 只读视图 */
  getLayerGroups(): Map<LayerType, THREE.Group> {
    return this.layers;
  }
  
  constructor(config: DigitalTwinConfig) {
    this.config = {
      containerId: config.containerId,
      floorPlan: config.floorPlan,
      wallHeight: config.wallHeight || 2.8,
      scale: config.scale || 0.01,
    };
    
    // 初始化Three.js
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1a2e);
    
    const container = document.getElementById(config.containerId);
    const width = container?.clientWidth || 800;
    const height = container?.clientHeight || 600;
    
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    this.camera.position.set(0, 8, 8);
    
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    container?.appendChild(this.renderer.domElement);
    
    // 轨道控制器
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2;
    
    // 光照
    this.setupLighting();
    
    // 初始化图层
    this.initLayers();
    
    // 构建场景
    this.buildFloorPlan();
    
    // 页面隐藏时暂停渲染（防止后台满速渲染累积卡死）
    this.visibilityHandler = () => {
      this.paused = document.hidden;
      if (!document.hidden) this.lastFrameTime = 0;
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
    
    // 启动渲染循环
    this.animate();
  }
  
  /** 清空图层并彻底释放子对象 GPU 资源（防多次重建泄漏导致卡死） */
  private clearGroup(group: THREE.Group): void {
    group.traverse((obj: any) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m: any) => this.disposeMaterial(m));
        else this.disposeMaterial(obj.material);
      }
    });
    group.clear();
  }
  
  // ═══════════════════════════════════════
  // 场景构建
  // ═══════════════════════════════════════

  private setupLighting(): void {
    const ambient = new THREE.AmbientLight(0xffffff, 0.4);
    this.scene.add(ambient);
    
    const directional = new THREE.DirectionalLight(0xffffff, 0.6);
    directional.position.set(5, 10, 5);
    directional.castShadow = true;
    this.scene.add(directional);
    
    // 半球光模拟天光
    const hemi = new THREE.HemisphereLight(0x87CEEB, 0x444444, 0.3);
    this.scene.add(hemi);
  }
  
  private initLayers(): void {
    const layerTypes: LayerType[] = ['wind', 'light', 'stars', 'compass', 'furniture', 'qiflow', 'taiji', 'sha'];
    for (const type of layerTypes) {
      const group = new THREE.Group();
      group.name = `layer_${type}`;
      this.scene.add(group);
      this.layers.set(type, group);
    }
  }
  
  /** 从FloorPlan生成3D墙体和地面 */
  private buildFloorPlan(): void {
    const { floorPlan, wallHeight, scale } = this.config;
    const w = floorPlan.dimensions.width * scale;
    const h = floorPlan.dimensions.height * scale;
    
    // 地面
    const floorGeo = new THREE.PlaneGeometry(w, h);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xd4c5a9, roughness: 0.8, metalness: 0.1,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(w / 2, 0, h / 2);
    floor.receiveShadow = true;
    this.scene.add(floor);
    
    // 外墙
    this.addWall(0, 0, w, 0, wallHeight);       // 北墙
    this.addWall(0, h, w, h, wallHeight);       // 南墙
    this.addWall(0, 0, 0, h, wallHeight);       // 西墙
    this.addWall(w, 0, w, h, wallHeight);       // 东墙
    
    // 房间内墙
    for (const room of floorPlan.rooms) {
      const rx = room.x * scale;
      const ry = room.y * scale;
      const rw = room.width * scale;
      const rh = room.height * scale;
      
      // 画房间轮廓内墙（简化：只画不与外墙重合的边）
      if (rx > 0.01) this.addWall(rx, ry, rx, ry + rh, wallHeight * 0.9);
      if (ry > 0.01) this.addWall(rx, ry, rx + rw, ry, wallHeight * 0.9);
      if (rx + rw < w - 0.01) this.addWall(rx + rw, ry, rx + rw, ry + rh, wallHeight * 0.9);
      if (ry + rh < h - 0.01) this.addWall(rx, ry + rh, rx + rw, ry + rh, wallHeight * 0.9);
      
      // 房间标签（地面）
      this.addRoomLabel(room, scale);
    }
    
    // 门（开口）
    for (const door of floorPlan.doors) {
      const dx = door.x * scale;
      const dy = door.y * scale;
      const dw = door.width * scale;
      const dh = door.height * scale;
      
      // 用透明盒子标记门的位置
      const doorGeo = new THREE.BoxGeometry(dw, wallHeight * 0.8, dh);
      const doorMat = new THREE.MeshBasicMaterial({
        color: 0x8B4513, transparent: true, opacity: 0.3,
      });
      const doorMesh = new THREE.Mesh(doorGeo, doorMat);
      doorMesh.position.set(dx + dw / 2, wallHeight * 0.4, dy + dh / 2);
      this.scene.add(doorMesh);
    }
  }
  
  private addWall(x1: number, y1: number, x2: number, y2: number, height: number): void {
    const dx = x2 - x1, dy = y2 - y1;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length < 0.01) return;
    
    const wallGeo = new THREE.BoxGeometry(length, height, 0.1);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xf5f5dc, roughness: 0.9, metalness: 0,
    });
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.set((x1 + x2) / 2, height / 2, (y1 + y2) / 2);
    wall.rotation.y = -Math.atan2(dy, dx);
    wall.castShadow = true;
    wall.receiveShadow = true;
    this.scene.add(wall);
  }
  
  private addRoomLabel(room: FloorPlanRoom, scale: number): void {
    // 使用Sprite作为始终朝向相机的文字标签
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, 256, 64);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(room.name, 128, 40);
    
    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(
      (room.x + room.width / 2) * scale,
      0.1,
      (room.y + room.height / 2) * scale
    );
    sprite.scale.set(1.5, 0.4, 1);
    this.scene.add(sprite);
  }
  
  // ═══════════════════════════════════════
  // 风场：曲线流线 + 流动动画
  // ═══════════════════════════════════════

  /** 加载风场数据，生成弯曲流线管道（风是带曲线的） */
  setWindField(data: WindFieldData): void {
    const group = this.layers.get('wind')!;
    this.clearGroup(group);
    this.windCurves = [];
    this.windCurveProgress = [];
    
    const { scale } = this.config;
    const w = this.config.floorPlan.dimensions.width * scale;
    const h = this.config.floorPlan.dimensions.height * scale;
    
    // 从网格数据生成多条弯曲流线（曲线路径）
    const streamlineCount = Math.min(data.grid.length, 30);
    
    for (let s = 0; s < streamlineCount; s++) {
      const src = data.grid[s % data.grid.length];
      const curvePoints: THREE.Vector3[] = [];
      
      // 从起点追踪一条弯曲路径（受速度场影响，自然弯曲）
      let cx = src.x * scale;
      let cz = src.y * scale;
      let vx = src.vx * scale * 0.3;
      let vz = src.vy * scale * 0.3;
      const height = 0.4 + Math.random() * 1.2;
      
      for (let step = 0; step < 40; step++) {
        curvePoints.push(new THREE.Vector3(cx, height, cz));
        
        // 查找最近的速度场点，插值方向（产生弯曲）
        const nearestIdx = Math.floor((cx / w) * data.width) + Math.floor((cz / h) * data.height) * data.width;
        if (nearestIdx >= 0 && nearestIdx < data.grid.length) {
          const nSrc = data.grid[nearestIdx];
          // 平滑混合方向 → 自然弯曲
          vx = vx * 0.7 + nSrc.vx * scale * 0.3 * 0.3;
          vz = vz * 0.7 + nSrc.vy * scale * 0.3 * 0.3;
        }
        
        // 添加轻微随机扰动（更自然的曲线）
        vx += (Math.random() - 0.5) * 0.02;
        vz += (Math.random() - 0.5) * 0.02;
        
        cx += vx;
        cz += vz;
        
        // 边界检查
        if (cx < 0 || cx > w || cz < 0 || cz > h) break;
      }
      
      if (curvePoints.length < 4) continue;
      
      // 用 CatmullRomCurve3 生成平滑曲线
      const curve = new THREE.CatmullRomCurve3(curvePoints, false, 'catmullrom', 0.5);
      const tubeGeo = new THREE.TubeGeometry(curve, curvePoints.length * 3, 0.015, 6, false);
      
      // 速度映射颜色：慢=浅蓝 快=白
      const speed = Math.min(Math.sqrt(src.vx * src.vx + src.vy * src.vy) / 5, 1);
      const tubeColor = new THREE.Color().setHSL(0.55 - speed * 0.15, 0.4, 0.6 + speed * 0.3);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: tubeColor, transparent: true, opacity: 0.0, // 初始透明，动画时渐显
      });
      
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.userData = { totalSegments: curvePoints.length * 3, type: 'windCurve' };
      group.add(tube);
      this.windCurves.push(tube);
      this.windCurveProgress.push(Math.random() * 100); // 错开起始相位
    }
    
    // 同时保留轻量粒子点缀
    const particleCount = Math.min(data.grid.length * 2, 2000);
    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const ps = data.grid[i % data.grid.length];
      positions[i * 3] = (ps.x + (Math.random() - 0.5) * 20) * scale;
      positions[i * 3 + 1] = 0.3 + Math.random() * 1.5;
      positions[i * 3 + 2] = (ps.y + (Math.random() - 0.5) * 20) * scale;
      velocities[i * 3] = ps.vx * scale * 0.08;
      velocities[i * 3 + 1] = 0;
      velocities[i * 3 + 2] = ps.vy * scale * 0.08;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ size: 0.03, color: 0xaaddff, transparent: true, opacity: 0.4 });
    this.windParticles = new THREE.Points(geo, mat);
    this.windPositions = positions;
    this.windVelocities = velocities;
    group.add(this.windParticles);
  }
  
  /** 每帧更新风曲线流动动画 + 粒子 */
  private updateWindParticles(): void {
    // 更新曲线管道流动（drawRange 扫描效果）
    for (let i = 0; i < this.windCurves.length; i++) {
      const tube = this.windCurves[i];
      const total = tube.userData.totalSegments || 30;
      const triCount = total * 6 * 2; // TubeGeometry faces
      this.windCurveProgress[i] = (this.windCurveProgress[i] + 0.8) % (triCount + 60);
      const progress = this.windCurveProgress[i];
      
      // 窗口式显示：只显示一段「流动窗口」
      const windowSize = Math.floor(triCount * 0.4);
      const start = Math.max(0, Math.floor(progress) - windowSize);
      const count = Math.min(windowSize, Math.floor(progress));
      tube.geometry.setDrawRange(start, count);
      
      // 透明度呼吸
      const mat = tube.material as THREE.MeshBasicMaterial;
      mat.opacity = count > 0 ? 0.35 + Math.sin(progress * 0.05) * 0.15 : 0;
    }
    
    // 更新辅助粒子
    if (!this.windParticles || !this.windPositions || !this.windVelocities) return;
    const { scale } = this.config;
    const w = this.config.floorPlan.dimensions.width * scale;
    const h = this.config.floorPlan.dimensions.height * scale;
    for (let i = 0; i < this.windPositions.length / 3; i++) {
      this.windPositions[i * 3] += this.windVelocities[i * 3];
      this.windPositions[i * 3 + 2] += this.windVelocities[i * 3 + 2];
      if (this.windPositions[i * 3] > w) this.windPositions[i * 3] = 0;
      if (this.windPositions[i * 3] < 0) this.windPositions[i * 3] = w;
      if (this.windPositions[i * 3 + 2] > h) this.windPositions[i * 3 + 2] = 0;
      if (this.windPositions[i * 3 + 2] < 0) this.windPositions[i * 3 + 2] = h;
    }
    (this.windParticles.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
  
  // ═══════════════════════════════════════
  // 气流：平滑弯曲管道 + 脉冲流动动画（气是弯着走的）
  // ═══════════════════════════════════════

  /** 加载气流路径，创建平滑弯曲管道（CatmullRomCurve3 + TubeGeometry） */
  setQiFlowPaths(paths: QiFlowPath[]): void {
    const group = this.layers.get('qiflow')!;
    this.clearGroup(group);
    this.qiFlowProgress = [];
    this.qiTubes = [];
    this.qiCurveParticles = [];
    
    const { scale } = this.config;
    
    for (const path of paths) {
      if (path.points.length < 4) continue;
      
      // 将路径点转为 THREE.Vector3
      const pts: THREE.Vector3[] = path.points.map(p =>
        new THREE.Vector3(p.x * scale, (p.z || 0.3), p.y * scale)
      );
      
      // CatmullRomCurve3 — 生成平滑弯曲路径
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
      const segments = Math.min(pts.length * 4, 200);
      
      // 管道粗细按强度变化：主脉粗、分支细
      const radius = path.type === 'main' ? 0.025 : path.type === 'branch' ? 0.015 : 0.01;
      const tubeGeo = new THREE.TubeGeometry(curve, segments, radius, 8, false);
      
      // 颜色按类型：主脉=青绿 分支=淡蓝 涡流=紫 死=灰
      let hue = 0.45; // 青绿
      if (path.type === 'branch') hue = 0.55;
      if (path.type === 'eddy') hue = 0.75;
      if (path.type === 'dead') hue = 0.0;
      const tubeColor = new THREE.Color().setHSL(hue, 0.7, 0.5);
      
      const tubeMat = new THREE.MeshBasicMaterial({
        color: tubeColor, transparent: true, opacity: 0.0,
        side: THREE.DoubleSide,
      });
      
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.userData = { pathType: path.type, totalSegments: segments, tubeIndex: this.qiTubes.length };
      group.add(tube);
      this.qiTubes.push(tube);
      this.qiFlowProgress.push(Math.random() * 50);
      
      // 沿曲线运动的粒子流：体现贴壁而行/拾阶而上（z分量）/遇水消散（dead路径末端淡出）
      if (path.type === 'main' || path.type === 'branch' || path.type === 'dead') {
        const pCount = path.type === 'main' ? 24 : 12;
        const pPos = new Float32Array(pCount * 3);
        const progress = new Float32Array(pCount);
        const pSpeeds = new Float32Array(pCount);
        for (let i = 0; i < pCount; i++) {
          progress[i] = i / pCount; // 错开初相
          pSpeeds[i] = 0.0018 + Math.random() * 0.0022;
          const pt = curve.getPointAt(progress[i]);
          pPos[i * 3] = pt.x; pPos[i * 3 + 1] = pt.y; pPos[i * 3 + 2] = pt.z;
        }
        const pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
        const pMat = new THREE.PointsMaterial({
          size: path.type === 'main' ? 0.06 : 0.045,
          color: tubeColor, transparent: true, opacity: 0.85,
          blending: THREE.AdditiveBlending, depthWrite: false,
        });
        const pPoints = new THREE.Points(pGeo, pMat);
        pPoints.userData = { type: 'qiCurveParticles' };
        group.add(pPoints);
        this.qiCurveParticles.push({
          points: pPoints, curve, progress, speeds: pSpeeds,
          dissipate: path.type === 'dead',
        });
      }

      // 每条路径添加发光尾迹粒子（沿曲线分布）
      if (path.type === 'main' && pts.length > 8) {
        const trailCount = Math.min(pts.length, 50);
        const trailPos = new Float32Array(trailCount * 3);
        for (let i = 0; i < trailCount; i++) {
          const t = i / trailCount;
          const pt = curve.getPointAt(t);
          trailPos[i * 3] = pt.x;
          trailPos[i * 3 + 1] = pt.y + 0.02;
          trailPos[i * 3 + 2] = pt.z;
        }
        const trailGeo = new THREE.BufferGeometry();
        trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
        const trailMat = new THREE.PointsMaterial({
          size: 0.04, color: tubeColor, transparent: true, opacity: 0.5,
          blending: THREE.AdditiveBlending,
        });
        const trail = new THREE.Points(trailGeo, trailMat);
        trail.userData = { type: 'qiTrail' };
        group.add(trail);
      }
    }
    
    this.qiFlowLines = group;
  }
  
  /** 气流管道脉冲流动动画 */
  private updateQiFlowAnimation(): void {
    for (let i = 0; i < this.qiTubes.length; i++) {
      const tube = this.qiTubes[i];
      const segments = tube.userData.totalSegments || 50;
      const triCount = segments * 8 * 2; // faces per tube
      
      // 流动速度：主脉慢而稳，分支快
      const speed = tube.userData.pathType === 'main' ? 1.2 : 2.0;
      this.qiFlowProgress[i] = (this.qiFlowProgress[i] + speed) % (triCount + 80);
      const progress = this.qiFlowProgress[i];
      
      // 脉冲窗口：显示流动的一段
      const windowSize = Math.floor(triCount * 0.5);
      const start = Math.max(0, Math.floor(progress) - windowSize);
      const count = Math.min(windowSize, Math.floor(progress));
      tube.geometry.setDrawRange(start, count);
      
      // 透明度脉冲：头部亮、尾部淡
      const mat = tube.material as THREE.MeshBasicMaterial;
      mat.opacity = count > 0 ? 0.4 + Math.sin(progress * 0.03) * 0.2 : 0;
    }
  }
  
  /** 设置太极场可视化 */
  setTaijiFields(fields: TaijiField[]): void {
    const group = this.layers.get('taiji')!;
    this.clearGroup(group);
    this.taijiParticles = [];
    
    const { scale } = this.config;
    
    for (const field of fields) {
      // 同心圆环表示能量场
      for (const ring of field.rings) {
        const ringGeo = new THREE.RingGeometry(
          ring.radius * scale * 0.8, ring.radius * scale, 32
        );
        const energyT = ring.energy / 100;
        const ringColor = new THREE.Color().setHSL(0.55 - energyT * 0.4, 0.6, 0.4);
        const ringMat = new THREE.MeshBasicMaterial({
          color: ringColor, transparent: true, opacity: 0.15 + energyT * 0.2,
          side: THREE.DoubleSide,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.set(field.center.x * scale, 0.03, field.center.y * scale);
        group.add(ringMesh);
      }
      
      // 太极中心点发光球
      const centerGeo = new THREE.SphereGeometry(0.08, 16, 16);
      const centerColor = field.separationType === 'division' ? 0xFFD700 :
                          field.separationType === 'partition' ? 0x87CEEB : 0xCCCCCC;
      const centerMat = new THREE.MeshBasicMaterial({
        color: centerColor, transparent: true, opacity: 0.6,
      });
      const centerSphere = new THREE.Mesh(centerGeo, centerMat);
      centerSphere.position.set(field.center.x * scale, 0.5, field.center.y * scale);
      centerSphere.userData = { fieldId: field.roomId, type: 'taiji' };
      group.add(centerSphere);

      // 双层粒子系统：70% 绕椭圆轨道回旋，30% 沿出口方向离开（部分流出部分回旋）
      if (field.energy > 20 && field.rings.length > 0) {
        const maxR = field.rings[field.rings.length - 1].radius * scale;
        const count = 30;
        const tp = {
          points: null as unknown as THREE.Points,
          center: new THREE.Vector3(field.center.x * scale, 0.4, field.center.y * scale),
          radiusX: maxR * 0.9,
          radiusZ: maxR * 0.65,
          angles: new Float32Array(count),
          angularSpeeds: new Float32Array(count),
          escape: new Uint8Array(count),
          escapeT: new Float32Array(count),
        };
        const tPos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          tp.angles[i] = Math.random() * Math.PI * 2;
          tp.angularSpeeds[i] = 0.008 + Math.random() * 0.012;
          tp.escape[i] = i < count * 0.3 ? 1 : 0; // 30% 流出
          tp.escapeT[i] = Math.random();
          tPos[i * 3] = tp.center.x + Math.cos(tp.angles[i]) * tp.radiusX;
          tPos[i * 3 + 1] = tp.center.y + Math.sin(tp.angles[i] * 2) * 0.08;
          tPos[i * 3 + 2] = tp.center.z + Math.sin(tp.angles[i]) * tp.radiusZ;
        }
        const tGeo = new THREE.BufferGeometry();
        tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
        const tMat = new THREE.PointsMaterial({
          size: 0.05, color: 0xFFD700, transparent: true, opacity: 0.7,
          blending: THREE.AdditiveBlending, depthWrite: false,
        });
        const tPoints = new THREE.Points(tGeo, tMat);
        tPoints.userData = { type: 'taijiParticles' };
        group.add(tPoints);
        tp.points = tPoints;
        this.taijiParticles.push(tp);
      }
    }
  }

  /** 沿曲线运动的气流粒子更新：贴壁前进、拾阶上升（曲线自带z）、遇水末端淡出重生 */
  private updateQiCurveParticles(): void {
    for (const sys of this.qiCurveParticles) {
      const posAttr = sys.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const n = sys.progress.length;
      for (let i = 0; i < n; i++) {
        sys.progress[i] += sys.speeds[i];
        if (sys.progress[i] >= 1) sys.progress[i] -= 1; // 循环重生
        const pt = sys.curve.getPointAt(sys.progress[i]);
        posAttr.setXYZ(i, pt.x, pt.y, pt.z);
      }
      posAttr.needsUpdate = true;
      // 遇水止路径：整体透明度随平均进度降低（末端消散感）
      if (sys.dissipate) {
        let avg = 0;
        for (let i = 0; i < n; i++) avg += sys.progress[i];
        avg /= n;
        (sys.points.material as THREE.PointsMaterial).opacity = 0.85 * (1 - avg * 0.8);
      }
    }
  }

  /** 太极场双层粒子更新：回旋层绕椭圆轨道，流出层沿切向螺旋向外离开后重生 */
  private updateTaijiParticles(): void {
    for (const tp of this.taijiParticles) {
      const posAttr = tp.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const n = tp.angles.length;
      for (let i = 0; i < n; i++) {
        tp.angles[i] += tp.angularSpeeds[i];
        if (tp.escape[i]) {
          // 流出粒子：半径逐渐外扩 + 上升，超出 2.2 倍后重生
          tp.escapeT[i] += 0.004;
          if (tp.escapeT[i] >= 1) { tp.escapeT[i] = 0; }
          const expand = 1 + tp.escapeT[i] * 1.2;
          posAttr.setXYZ(
            i,
            tp.center.x + Math.cos(tp.angles[i]) * tp.radiusX * expand,
            tp.center.y + tp.escapeT[i] * 0.6,
            tp.center.z + Math.sin(tp.angles[i]) * tp.radiusZ * expand,
          );
        } else {
          // 回旋粒子：稳定椭圆轨道 + 微幅垂直波动
          posAttr.setXYZ(
            i,
            tp.center.x + Math.cos(tp.angles[i]) * tp.radiusX,
            tp.center.y + Math.sin(tp.angles[i] * 2) * 0.08,
            tp.center.z + Math.sin(tp.angles[i]) * tp.radiusZ,
          );
        }
      }
      posAttr.needsUpdate = true;
    }
  }

  // ═══════════════════════════════════════
  // 采光：直线光柱 + 扫描动画（光是直线，也会动画展示）
  // ═══════════════════════════════════════

  /** 设置采光：用直线光柱从窗户射入，带扫描动画 */
  setLightField(data: LightFieldData): void {
    const group = this.layers.get('light')!;
    this.clearGroup(group);
    this.lightRays = [];
    
    const { scale } = this.config;
    const w = this.config.floorPlan.dimensions.width * scale;
    const h = this.config.floorPlan.dimensions.height * scale;
    const wallHeight = this.config.wallHeight;
    
    // 光线从四面窗户射入（直线的）
    // 窗户位置：各墙中部偏上
    const windowSources = [
      // 北窗（y=0墙）→ 向南射入
      { x: w * 0.3, y: wallHeight * 0.7, z: 0, dx: 0, dy: -0.5, dz: 1 },
      { x: w * 0.7, y: wallHeight * 0.8, z: 0, dx: 0, dy: -0.4, dz: 1 },
      // 南窗（z=h墙）→ 向北射入
      { x: w * 0.4, y: wallHeight * 0.75, z: h, dx: 0, dy: -0.5, dz: -1 },
      { x: w * 0.6, y: wallHeight * 0.85, z: h, dx: 0, dy: -0.4, dz: -1 },
      // 东窗（x=w墙）→ 向西射入
      { x: w, y: wallHeight * 0.7, z: h * 0.3, dx: -1, dy: -0.5, dz: 0 },
      { x: w, y: wallHeight * 0.8, z: h * 0.6, dx: -1, dy: -0.4, dz: 0 },
      // 西窗（x=0墙）→ 向东射入
      { x: 0, y: wallHeight * 0.75, z: h * 0.4, dx: 1, dy: -0.5, dz: 0 },
      { x: 0, y: wallHeight * 0.85, z: h * 0.7, dx: 1, dy: -0.4, dz: 0 },
    ];
    
    for (let i = 0; i < windowSources.length; i++) {
      const src = windowSources[i];
      
      // 根据光照网格数据决定光线亮度
      const gridRow = Math.floor((i / windowSources.length) * 3);
      const gridCol = Math.floor(((i % 2) + 0.5) * 1.5);
      const brightness = (data.grid[gridRow]?.[gridCol] ?? 50) / 100;
      
      if (brightness < 0.2) continue; // 太暗的不画光线
      
      // 光柱 = 细长圆柱体（直线！）
      const rayLength = Math.min(w, h) * 0.6 * brightness;
      const rayGeo = new THREE.CylinderGeometry(0.008, 0.025, rayLength, 6, 1, true);
      
      // 光线颜色：金黄色透明
      const rayColor = new THREE.Color().setHSL(0.12, 0.8, 0.5 + brightness * 0.3);
      const rayMat = new THREE.MeshBasicMaterial({
        color: rayColor, transparent: true, opacity: 0.0, // 动画控制
        side: THREE.DoubleSide,
      });
      
      const ray = new THREE.Mesh(rayGeo, rayMat);
      
      // 计算光线方向并定位
      const dir = new THREE.Vector3(src.dx, src.dy, src.dz).normalize();
      const midPoint = new THREE.Vector3(
        src.x + dir.x * rayLength * 0.5,
        src.y + dir.y * rayLength * 0.5,
        src.z + dir.z * rayLength * 0.5,
      );
      ray.position.copy(midPoint);
      
      // 旋转圆柱体对齐光线方向
      const up = new THREE.Vector3(0, 1, 0);
      const quat = new THREE.Quaternion().setFromUnitVectors(up, dir);
      ray.quaternion.copy(quat);
      
      ray.userData = { type: 'lightRay', brightness, index: i };
      group.add(ray);
      this.lightRays.push(ray);
      
      // 地面光斑（光线落地点）
      const groundHit = new THREE.Vector3(
        src.x + dir.x * rayLength,
        0.01,
        src.z + dir.z * rayLength,
      );
      const spotGeo = new THREE.CircleGeometry(0.15 + brightness * 0.2, 16);
      const spotMat = new THREE.MeshBasicMaterial({
        color: rayColor, transparent: true, opacity: brightness * 0.25,
        side: THREE.DoubleSide,
      });
      const spot = new THREE.Mesh(spotGeo, spotMat);
      spot.rotation.x = -Math.PI / 2;
      spot.position.copy(groundHit);
      spot.userData = { type: 'lightSpot' };
      group.add(spot);
    }
  }
  
  /** 光线扫描动画：依次亮起、呼吸闪烁 */
  private updateLightRayAnimation(): void {
    if (this.lightRays.length === 0) return;
    this.lightRayPhase += 0.02;
    
    for (let i = 0; i < this.lightRays.length; i++) {
      const ray = this.lightRays[i];
      const brightness = ray.userData.brightness || 0.5;
      const mat = ray.material as THREE.MeshBasicMaterial;
      
      // 依次亮起的扫描效果 + 呼吸闪烁
      const phase = this.lightRayPhase - i * 0.3;
      const scanWave = Math.max(0, Math.sin(phase * 0.8));
      const breathe = 0.8 + Math.sin(this.lightRayPhase * 1.5 + i) * 0.2;
      mat.opacity = brightness * scanWave * breathe * 0.5;
    }
  }
  
  // ═══════════════════════════════════════
  // 九星能量球
  // ═══════════════════════════════════════

  /** 设置九星能量球浮动显示 */
  setStarEnergy(data: StarEnergyData): void {
    const group = this.layers.get('stars')!;
    this.clearGroup(group);
    
    const { scale } = this.config;
    
    for (const palace of data.palaces) {
      const element = palace.element || STAR_ELEMENT[palace.star] || '土';
      const color = WUXING_COLOR[element] || 0xFFFFFF;
      const radius = 0.15 + (palace.intensity / 100) * 0.25;
      
      // 发光球体
      const sphereGeo = new THREE.SphereGeometry(radius, 16, 16);
      const sphereMat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.7,
      });
      const sphere = new THREE.Mesh(sphereGeo, sphereMat);
      sphere.position.set(
        palace.x * scale, 1.8, palace.y * scale
      );
      sphere.userData = { palaceId: palace.id, star: palace.star };
      group.add(sphere);
      
      // 外层光晕
      const glowGeo = new THREE.SphereGeometry(radius * 1.5, 16, 16);
      const glowMat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.2,
      });
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.position.copy(sphere.position);
      group.add(glow);
    }
  }
  
  // ═══════════════════════════════════════
  // 罗盘叠加
  // ═══════════════════════════════════════

  /** 添加地面罗盘叠加 */
  addCompassOverlay(): void {
    const group = this.layers.get('compass')!;
    this.clearGroup(group);
    
    const { scale } = this.config;
    const w = this.config.floorPlan.dimensions.width * scale;
    const h = this.config.floorPlan.dimensions.height * scale;
    const cx = w / 2, cz = h / 2;
    const radius = Math.min(w, h) * 0.45;
    
    // 24山方位线
    const mountains24 = [
      '子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙',
      '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬',
    ];
    
    for (let i = 0; i < 24; i++) {
      const angle = (i * 15) * Math.PI / 180;
      const isMajor = i % 3 === 0;
      
      const points = [
        new THREE.Vector3(cx, 0.01, cz),
        new THREE.Vector3(
          cx + radius * Math.sin(angle),
          0.01,
          cz - radius * Math.cos(angle)
        ),
      ];
      
      const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
      const lineMat = new THREE.LineBasicMaterial({
        color: isMajor ? 0xFFD700 : 0x888888,
        transparent: true, opacity: isMajor ? 0.7 : 0.3,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      group.add(line);
    }
    
    // 外圈
    const circlePoints: THREE.Vector3[] = [];
    for (let deg = 0; deg <= 360; deg += 5) {
      const rad = deg * Math.PI / 180;
      circlePoints.push(new THREE.Vector3(
        cx + radius * Math.sin(rad), 0.01, cz - radius * Math.cos(rad)
      ));
    }
    const circleGeo = new THREE.BufferGeometry().setFromPoints(circlePoints);
    const circleMat = new THREE.LineBasicMaterial({ color: 0xFFD700, transparent: true, opacity: 0.5 });
    group.add(new THREE.Line(circleGeo, circleMat));
  }
  
  // ═══════════════════════════════════════
  // 图层控制
  // ═══════════════════════════════════════

  /** 显示/隐藏图层 */
  setLayerVisible(layer: LayerType, visible: boolean): void {
    const group = this.layers.get(layer);
    if (group) group.visible = visible;
  }
  
  /** 获取图层可见状态 */
  getLayerVisible(layer: LayerType): boolean {
    return this.layers.get(layer)?.visible ?? false;
  }
  
  // ═══════════════════════════════════════
  // 视角控制
  // ═══════════════════════════════════════

  /** 切换到俯瞰视角 */
  setTopView(): void {
    const { scale } = this.config;
    const w = this.config.floorPlan.dimensions.width * scale;
    const h = this.config.floorPlan.dimensions.height * scale;
    this.camera.position.set(w / 2, Math.max(w, h) * 1.2, h / 2);
    this.camera.lookAt(w / 2, 0, h / 2);
    this.controls.target.set(w / 2, 0, h / 2);
  }
  
  /** 切换到第一人称漫游视角 */
  setFirstPersonView(x?: number, z?: number): void {
    const { scale } = this.config;
    const w = this.config.floorPlan.dimensions.width * scale;
    const h = this.config.floorPlan.dimensions.height * scale;
    const px = x ?? w / 2;
    const pz = z ?? h / 2;
    this.camera.position.set(px, 1.6, pz);
    this.camera.lookAt(px, 1.6, pz - 1);
    this.controls.target.set(px, 1.6, pz - 1);
  }
  
  /** 切换到斜45°视角（默认初始视角） */
  setIsometricView(): void {
    const { scale } = this.config;
    const w = this.config.floorPlan.dimensions.width * scale;
    const h = this.config.floorPlan.dimensions.height * scale;
    const dist = Math.max(w, h) * 0.8;
    this.camera.position.set(w / 2 + dist * 0.5, dist * 0.7, h / 2 + dist * 0.5);
    this.camera.lookAt(w / 2, 0, h / 2);
    this.controls.target.set(w / 2, 0, h / 2);
  }
  
  /** 切换到正南视角（看向北，风水标准视角） */
  setSouthFacingView(): void {
    const { scale } = this.config;
    const w = this.config.floorPlan.dimensions.width * scale;
    const h = this.config.floorPlan.dimensions.height * scale;
    this.camera.position.set(w / 2, 5, h + 3);
    this.camera.lookAt(w / 2, 0, h / 2);
    this.controls.target.set(w / 2, 0, h / 2);
  }
  
  /** 标签碰撞检测节流计数器（每 6 帧执行一次 NDC 碰撞） */
  private labelCollideCounter = 0;

  /** LOD字体显示控制 + NDC 屏幕空间碰撞防拥挤
   * ─ 距离 LOD：远景只显警告级(>=7)，中景显凶位(>=5)，近景全部
   * ─ NDC 碰撞：可见标签投影到屏幕空间，重叠时按优先级（警告高于普通，近者优先）隐藏低级标签
   */
  updateLODLabels(): void {
    const camPos = this.camera.position;
    const { scale } = this.config;
    const w = this.config.floorPlan.dimensions.width * scale;
    const h = this.config.floorPlan.dimensions.height * scale;
    const center = new THREE.Vector3(w / 2, 0, h / 2);
    const distance = camPos.distanceTo(center);
    
    // 距离阈值
    const closeThreshold = Math.max(w, h) * 0.5; // 近距离：显示所有
    const mediumThreshold = Math.max(w, h) * 1.0; // 中距离：只显示重要
    
    // 阶段1：距离 LOD 初筛
    const shaGroup = this.layers.get('sha');
    const candidates: Array<{ sprite: any; level: number; camDist: number }> = [];
    if (shaGroup) {
      shaGroup.children.forEach((child: any) => {
        if (child.userData?.type === 'sha_label') {
          const level = child.userData.level || 5;
          let visible: boolean;
          if (distance > mediumThreshold) {
            // 远距离：只显示警告级别(>=7)
            visible = level >= 7;
          } else if (distance > closeThreshold) {
            // 中距离：显示凶位(>=5)
            visible = level >= 5;
          } else {
            // 近距离：全部显示
            visible = true;
          }
          child.visible = visible;
          if (visible) {
            candidates.push({ sprite: child, level, camDist: camPos.distanceTo(child.position) });
          }
        }
      });
    }

    // 阶段2：NDC 屏幕空间碰撞（每 6 帧一次，降低开销）
    this.labelCollideCounter = (this.labelCollideCounter + 1) % 6;
    if (this.labelCollideCounter !== 0 || candidates.length < 2) return;

    const fovTan = Math.tan((this.camera.fov * Math.PI / 180) / 2);
    const aspect = this.camera.aspect || 1;
    // 优先级：警告级别高者优先，同级距相机近者优先
    candidates.sort((a, b) => (b.level - a.level) || (a.camDist - b.camDist));

    const placed: Array<{ x: number; y: number; hw: number; hh: number }> = [];
    const ndc = new THREE.Vector3();
    for (const c of candidates) {
      ndc.copy(c.sprite.position).project(this.camera);
      // 在相机背后或视口外：直接隐藏
      if (ndc.z > 1 || Math.abs(ndc.x) > 1.2 || Math.abs(ndc.y) > 1.2) {
        c.sprite.visible = false;
        continue;
      }
      // 投影尺寸估算：sprite 世界尺寸 / (距离 × tan(fov/2))
      const hw = (c.sprite.scale.x / 2) / (c.camDist * fovTan) / aspect;
      const hh = (c.sprite.scale.y / 2) / (c.camDist * fovTan);
      // 与已放置标签矩形重叠检测
      let overlap = false;
      for (const p of placed) {
        if (Math.abs(ndc.x - p.x) < hw + p.hw && Math.abs(ndc.y - p.y) < hh + p.hh) {
          overlap = true;
          break;
        }
      }
      if (overlap) {
        c.sprite.visible = false; // 低优先级重叠标签隐藏
      } else {
        placed.push({ x: ndc.x, y: ndc.y, hw, hh });
      }
    }
  }
  
  // ═══════════════════════════════════════
  // 交互
  // ═══════════════════════════════════════

  /** 通过射线检测点击宫位/家具 */
  raycastAt(screenX: number, screenY: number): { type: string; data: any } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((screenX - rect.left) / rect.width) * 2 - 1,
      -((screenY - rect.top) / rect.height) * 2 + 1
    );
    
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, this.camera);
    
    // 检测九星能量球
    const starsGroup = this.layers.get('stars');
    if (starsGroup) {
      const intersects = raycaster.intersectObjects(starsGroup.children, true);
      if (intersects.length > 0) {
        const hit = intersects[0].object;
        if (hit.userData.palaceId) {
          return { type: 'palace', data: hit.userData };
        }
      }
    }
    
    return null;
  }
  
  // ═══════════════════════════════════════
  // 渲染循环
  // ═══════════════════════════════════════

  private animate = (): void => {
    this.animationId = requestAnimationFrame(this.animate);
    // 页面隐藏时跳过渲染（防后台累积卡死）
    if (this.paused) return;

    // ── FPS 采样：每 60 帧评估一次，低于阈值逐级降质，恢复后升质 ──
    const now = performance.now();
    if (this.lastFrameTime > 0) {
      this.fpsAccum += now - this.lastFrameTime;
      this.fpsFrames++;
      if (this.fpsFrames >= 60) {
        const avgFps = 1000 / (this.fpsAccum / this.fpsFrames);
        if (avgFps < 22 && this.qualityLevel > 0) {
          this.qualityLevel--;
          this.applyQualityLevel();
        } else if (avgFps > 50 && this.qualityLevel < 2) {
          this.qualityLevel++;
          this.applyQualityLevel();
        }
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }
    }
    this.lastFrameTime = now;

    // 最低质量时动画特效隔帧更新（控制器/渲染不跳，保交互流畅）
    this.frameSkip = (this.frameSkip + 1) % 2;
    const runFx = this.qualityLevel > 0 || this.frameSkip === 0;

    if (runFx) {
      // 更新风粒子
      this.updateWindParticles();

      // 更新气流流线动画（流动效果）
      this.updateQiFlowAnimation();

      // 沿曲线运动的气流粒子 + 太极场双层粒子
      this.updateQiCurveParticles();
      this.updateTaijiParticles();

      // 九星球浮动动画
      const starsGroup = this.layers.get('stars');
      if (starsGroup) {
        const time = Date.now() * 0.001;
        starsGroup.children.forEach((child: any, i: number) => {
          if (child instanceof THREE.Mesh && child.userData.palaceId) {
            child.position.y = 1.8 + Math.sin(time + i * 0.5) * 0.1;
          }
        });
      }

      // 太极场脉动动画
      const taijiGroup = this.layers.get('taiji');
      if (taijiGroup) {
        const time = Date.now() * 0.001;
        taijiGroup.children.forEach((child: any, i: number) => {
          if (child instanceof THREE.Mesh && child.geometry instanceof THREE.RingGeometry) {
            const pulse = 0.15 + Math.sin(time * 1.5 + i * 0.3) * 0.05;
            (child.material as THREE.MeshBasicMaterial).opacity = pulse;
          }
        });
      }

      this.updateLightRayAnimation();
    }

    this.controls.update();
    this.updateLODLabels();
    this.renderer.render(this.scene, this.camera);
  };

  /** 应用质量级别：L2 全特效 / L1 关阴影 / L0 半分辨率+跳帧 */
  private applyQualityLevel(): void {
    const level = this.qualityLevel;
    this.renderer.shadowMap.enabled = level >= 2;
    this.renderer.setPixelRatio(
      level === 0 ? Math.min(window.devicePixelRatio, 1) : Math.min(window.devicePixelRatio, 2),
    );
    // 阴影开关切换后需强制材质重编译
    this.scene.traverse((obj: any) => {
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m: any) => { m.needsUpdate = true; });
      }
    });
  }
  
  // ═══════════════════════════════════════
  // 煞位标注
  // ═══════════════════════════════════════

  /** 设置煞位3D标注（八宅/流年/坐向） */
  setShaMarkers(markers: ShaMarker3D[]): void {
    const group = this.layers.get('sha')!;
    renderShaMarkersToGroup(group, markers);
  }

  /** 根据配置自动生成并渲染煞位标注 */
  generateAndSetShaMarkers(config: Omit<ShaMarkersConfig, 'floorWidth' | 'floorHeight' | 'scale'>): void {
    const markers = generateShaMarkers({
      ...config,
      floorWidth: this.config.floorPlan.dimensions.width,
      floorHeight: this.config.floorPlan.dimensions.height,
      scale: this.config.scale,
    });
    this.setShaMarkers(markers);
  }

  /** 设置完整气流模拟结果（路径+太极场一次性设置） */
  setQiFlowResult(result: QiFlowResult): void {
    this.setQiFlowPaths(result.paths);
    this.setTaijiFields(result.taijiFields);
  }

  /** 调整画布大小 */
  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }
  
  /** 销毁 - 完整释放所有 GPU 资源，防止内存泄漏 */
  dispose(): void {
    cancelAnimationFrame(this.animationId);
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    
    // 遍历场景中所有对象，释放 geometry/material/texture
    this.scene.traverse((object: any) => {
      if (object.geometry) {
        object.geometry.dispose();
      }
      if (object.material) {
        if (Array.isArray(object.material)) {
          object.material.forEach((mat: any) => this.disposeMaterial(mat));
        } else {
          this.disposeMaterial(object.material);
        }
      }
    });
    
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    
    // 移除 DOM 元素
    const container = document.getElementById(this.config.containerId);
    if (container && this.renderer.domElement.parentNode === container) {
      container.removeChild(this.renderer.domElement);
    }
    
    this.scene.clear();
    this.layers.clear();
    this.windParticles = null;
    this.windPositions = null;
    this.windVelocities = null;
    this.windCurves = [];
    this.windCurveProgress = [];
    this.qiTubes = [];
    this.qiFlowProgress = [];
    this.qiCurveParticles = [];
    this.taijiParticles = [];
    this.lightRays = [];
  }
  
  private disposeMaterial(material: any): void {
    if (!material) return;
    // 释放材质关联的所有纹理
    const textureProps = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap'];
    for (const prop of textureProps) {
      if (material[prop]) {
        material[prop].dispose();
      }
    }
    material.dispose();
  }
}
