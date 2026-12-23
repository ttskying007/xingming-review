/**
 * 室内气场模拟视图（R2b）— FengshuiHomeLayoutPanel「气场模拟」Tab
 *
 * 集成：
 *  - 半拉格朗日流体速度场热力图 + 黏菌信息素驻留热力图（QiSimClient 驱动，Worker 优先）
 *  - 气口放置/选择工具 + 四滑杆（扩散角度/气速/能量强度/消散周期）+ 朝向 + 进/出气切换
 *  - 门窗自动预置为气口（可改可删）
 *  - 播放/暂停/重置 + 图层开关（速度场/信息素/气口/采光/九宫）
 *  - 采光模拟（太阳方位随时辰）+ 动态九宫（年紫白飞星）叠加
 */

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Play, Pause, RotateCcw, Plus, Trash2, Wind, Sun, Grid3x3, Droplets, Waves, Sparkles, Thermometer } from 'lucide-react';
import type { FloorPlan } from '../../../engine/fengshui/yang/floorplan_models';
import type { QiInlet, QiSimFrame } from '../../../engine/fengshui/qi_simulation/types';
import { QiSimClient } from '../../../engine/fengshui/qi_simulation/qi_sim_worker_client';
import { presetInletsFromFloorPlan, deriveRoomClimateInlets, isWetRoom, isHeatRoom } from '../../../engine/fengshui/qi_simulation/qi_simulation';
// G52 性能/视觉参数：30fps 渲染上限 + 粒子数按户型面积缩放 + 画布容器自适应
import { FRAME_INTERVAL_30FPS, calcParticleCount } from '../../../engine/fengshui/qi_simulation/qi_field_params';
// G53 真三元九运：年星（元界重置）/运星/流月星 + 三层飞星盘（替代本地"年数字和 11-s"伪算法）
import { STAR_NAMES, PALACE_NAMES, buildSanYuanPan } from '../../../engine/fengshui/sanyuan_jiuyun';

interface QiFieldSimViewProps {
  floorPlan: FloorPlan | null;
  /** 立向角度（度），用于气口默认朝向参考 */
  facing?: number;
  /** 气口变更回写（存入 FloorPlan.qiInlets） */
  onInletsChange?: (inlets: QiInlet[]) => void;
}

/** 画布自适应（G52）：宽度跟随容器，高度按户型比例 clamp，消除固定 640×440 小且靠左问题 */
const CANVAS_MIN_H = 260;
const CANVAS_MAX_H = 480;

// ── 年紫白飞星（G53 已替换为真三元九运模块 sanyuan_jiuyun） ──

/**
 * 速度热力色带（B4 优化：7 档平滑插值）
 * 深海青 #0b1e3d → 冰蓝 #0e7490 → 青 #22d3ee → 薄荷 #a7f3d0 → 暖黄 #fde68a → 橙 #fb923c → 红 #ef4444
 */
const SPEED_STOPS: Array<[number, number, number]> = [
  [11, 30, 61], [14, 116, 144], [34, 211, 238], [167, 243, 208],
  [253, 230, 138], [251, 146, 60], [239, 68, 68],
];
function speedColor(v: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, v));
  const seg = Math.min(5, Math.floor(t * 6));
  const f = t * 6 - seg;
  const c0 = SPEED_STOPS[seg], c1 = SPEED_STOPS[Math.min(6, seg + 1)];
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * f),
    Math.round(c0[1] + (c1[1] - c0[1]) * f),
    Math.round(c0[2] + (c1[2] - c0[2]) * f),
  ];
}

/**
 * 气流粒子颜色（B2：青金调，与深底对比柔和，区别于热力色带避免视觉混叠）
 * 低速青灰 → 中速青玉 → 高速金白
 */
function particleColor(v: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, v));
  // 三段：[70,90,110] → [160,255,230] → [255,235,180]
  if (t < 0.5) {
    const f = t / 0.5;
    return [
      Math.round(70 + (160 - 70) * f),
      Math.round(90 + (255 - 90) * f),
      Math.round(110 + (230 - 110) * f),
    ];
  }
  const f = (t - 0.5) / 0.5;
  return [
    Math.round(160 + (255 - 160) * f),
    Math.round(255),
    Math.round(230 + (180 - 230) * f),
  ];
}

/**
 * B1202 信息素密度经典热力色带（用户参考图1 对标）：
 * 低=绿 #10b981 → 黄绿 #84cc16 → 黄 #facc15 → 橙 #f97316 → 高=红 #ef4444
 * 4 段平滑插值；对标「红色高密度集中区、绿色中低密度扩散区」。
 */
const DENSITY_STOPS: Array<[number, number, number]> = [
  [16, 185, 129], [132, 204, 22], [250, 204, 21], [249, 115, 22], [239, 68, 68],
];
function densityHeatColor(v: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, v));
  const seg = Math.min(3, Math.floor(t * 4));
  const f = t * 4 - seg;
  const c0 = DENSITY_STOPS[seg], c1 = DENSITY_STOPS[seg + 1];
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * f),
    Math.round(c0[1] + (c1[1] - c0[1]) * f),
    Math.round(c0[2] + (c1[2] - c0[2]) * f),
  ];
}

export default function QiFieldSimView({ floorPlan, facing = 180, onInletsChange }: QiFieldSimViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const clientRef = useRef<QiSimClient | null>(null);
  const rafRef = useRef<number | null>(null);
  const frameRef = useRef<QiSimFrame | null>(null);
  const busyRef = useRef(false);
  // G52 画布容器自适应 + 信息素拖尾离屏缓冲
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trailRef = useRef<HTMLCanvasElement | null>(null);
  // 热力场临时画布（putImageData 不受 translate 影响，先绘后带偏移合成）
  const heatTmpRef = useRef<HTMLCanvasElement | null>(null);
  // B2 气流粒子（plan 坐标系；px/py 存上一帧位置用于画流动线段）
  const particlesRef = useRef<Array<{ x: number; y: number; px: number; py: number; age: number }>>([]);
  const [canvasSize, setCanvasSize] = useState({ w: 640, h: 440 });

  const [inlets, setInlets] = useState<QiInlet[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [ready, setReady] = useState(false);
  const [usingWorker, setUsingWorker] = useState(false);
  const [layers, setLayers] = useState({ heatmap: false, speed: true, pheromone: true, inlets: true, light: false, jiugong: false, water: true, particles: true });
  const [hour, setHour] = useState(12);
  const [year, setYear] = useState(new Date().getFullYear());
  // G53 流月星盘月份（公历月近似农历月序）+ 三层飞星盘切换（运星盘/年星盘/流月盘）
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [panLayer, setPanLayer] = useState<'yun' | 'year' | 'month'>('year');

  // 显示缩放：floorplan 像素 → canvas（居中贴齐：户型实际绘制区偏移）
  const scale = useMemo(() => {
    if (!floorPlan) return 1;
    return Math.min(canvasSize.w / floorPlan.dimensions.width, canvasSize.h / floorPlan.dimensions.height);
  }, [floorPlan, canvasSize]);

  // 户型绘制区在画布内的居中偏移（修复：粒子层铺满容器而热力图按比例留白导致的错位）
  const planPxW = floorPlan ? Math.round(floorPlan.dimensions.width * scale) : 0;
  const planPxH = floorPlan ? Math.round(floorPlan.dimensions.height * scale) : 0;
  const offX = Math.max(0, Math.round((canvasSize.w - planPxW) / 2));
  const offY = Math.max(0, Math.round((canvasSize.h - planPxH) / 2));

  /** 清除拖尾残影缓冲（户型切换/重置/画布尺寸变化时调用，防新老图叠加） */
  const clearTrail = useCallback(() => {
    const t = trailRef.current;
    if (t) t.getContext('2d')?.clearRect(0, 0, t.width, t.height);
  }, []);

  // G52 粒子数按户型面积缩放（2000-6000 动态，替代固定 4000）
  const particleCount = useMemo(() => {
    if (!floorPlan) return 4000;
    return calcParticleCount(floorPlan.dimensions.width, floorPlan.dimensions.height);
  }, [floorPlan]);

  const selected = inlets.find(i => i.id === selectedId) || null;

  // ── 门窗自动预置气口 ──
  useEffect(() => {
    if (!floorPlan) { setInlets([]); return; }
    if (floorPlan.qiInlets && floorPlan.qiInlets.length > 0) {
      setInlets(floorPlan.qiInlets);
    } else {
      // 门窗预设 + 房间气候源（厨房热源/卫生间污浊出气）一并预置
      setInlets([...presetInletsFromFloorPlan(floorPlan), ...deriveRoomClimateInlets(floorPlan)]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floorPlan?.id]);

  // ── G52 容器自适应：宽度跟随容器、高度按户型比例 clamp（消除固定小画布） ──
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.max(320, Math.floor(el.clientWidth));
      const h = floorPlan
        ? Math.max(CANVAS_MIN_H, Math.min(CANVAS_MAX_H, Math.round(w * floorPlan.dimensions.height / Math.max(floorPlan.dimensions.width, 1))))
        : 440;
      setCanvasSize(s => (s.w === w && s.h === h ? s : { w, h }));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [floorPlan]);

  // 最新 inlets / draw 引用：供 initSim 与 loop 使用，避免 stale closure
  const inletsRef = useRef<QiInlet[]>([]);
  useEffect(() => { inletsRef.current = inlets; }, [inlets]);
  const drawRef = useRef<() => void>(() => {});

  // ── 初始化模拟（仅户型变化时重建）——防抖 ──
  const initSim = useCallback(async () => {
    if (!floorPlan) return;
    const client = clientRef.current ?? new QiSimClient();
    clientRef.current = client;
    setReady(false);
    // 清除旧帧与残影缓冲：防止新户型初始化期间旧热力图残留叠加（用户反馈：新老图叠在一起）
    frameRef.current = null;
    clearTrail();
    particlesRef.current = [];
    drawRef.current();
    // A3：实时模拟参数（G52 粒子数按户型面积缩放；主线程降级时自动回落，见 qi_sim_worker_client）
    const useW = await client.init(floorPlan, inletsRef.current, {
      particleCount,
      pheromoneDiffusion: 0.18,
      velocityDecay: 0.9985,
    });
    setUsingWorker(useW);
    setReady(true);
    // 初始渲染一帧
    try {
      const f = await client.stepFrame(1);
      frameRef.current = f;
      drawRef.current();
    } catch { /* ignore */ }
    // 就绪即自动播放：打开 Tab 就能看到气流扩散过程
    setPlaying(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floorPlan]);

  useEffect(() => {
    const t = setTimeout(() => { initSim(); }, 300);
    return () => clearTimeout(t);
  }, [initSim]);

  // ── 气口调参/增删：增量下发，不销毁重建（保留已扩散的场） ──
  useEffect(() => {
    if (!ready || !clientRef.current) return;
    clientRef.current.updateInlets(inlets)
      .then(() => { drawRef.current(); })
      .catch(() => { /* ignore */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inlets]);

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    clientRef.current?.dispose();
    clientRef.current = null;
  }, []);

  // ── 动画循环（G52：30fps 渲染上限节流；步数按渲染间隔缩放保持模拟速率恒定） ──
  const lastRenderRef = useRef(0);
  const loop = useCallback(() => {
    const client = clientRef.current;
    const now = performance.now();
    if (!client || busyRef.current || (lastRenderRef.current !== 0 && now - lastRenderRef.current < FRAME_INTERVAL_30FPS)) {
      rafRef.current = requestAnimationFrame(loop);
      return;
    }
    busyRef.current = true;
    // 步数随渲染间隔缩放：30fps→2 步、60fps→1 步；clamp [1,8] 防止慢机雪崩
    const dtMs = lastRenderRef.current ? now - lastRenderRef.current : 33.3;
    lastRenderRef.current = now;
    const steps = Math.max(1, Math.min(8, Math.round(dtMs / 16.7)));
    client.stepFrame(steps)
      .then(f => { frameRef.current = f; drawRef.current(); })
      .catch(() => { /* SKIP 或错误：跳过本帧 */ })
      .finally(() => { busyRef.current = false; });
    rafRef.current = requestAnimationFrame(loop);
  }, []);

  useEffect(() => {
    if (playing && ready) {
      rafRef.current = requestAnimationFrame(loop);
    }
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [playing, ready, loop]);

  // 图层/参数变化即时重绘（暂停态）；画布尺寸变化同步清除残影（缓冲尺寸随画布，避免错位叠加）
  /**
   * B5093 —— 这里的 `draw` **故意不进 deps**：它是每次渲染新建的闭包，
   * 进了 deps 就变成"每次渲染重绘一遍"（气场的拖影会被反复清空）。
   * 但原写法把 `eslint-disable-next-line` 写在**同一行代码后面**
   * ⇒ "下一行"是别的语句，这一行的 `exhaustive-deps` **照报**，豁免形同虚设
   * （ESLint 也不会把它报成 unused ⇒ 代码看起来"已豁免"，实际一点也没豁免）。
   * 现挪到**独占一行**，豁免才真正生效。
   *
   * 更值得记的是：那条"没生效"的豁免**实际豁免了下一行**——
   * 也就是下面这个 `clearTrail` 的 effect ⇒ 它的 `exhaustive-deps` 一直被**静默压住**。
   * 修好位置后它立刻浮出来（本轮把两条一起显式豁免，警告数 48 → 47）。
   * `clearTrail` 同理不进 deps：它随 worker/缓冲状态重建，进了 deps 会在画布尺寸变化时反复清拖影。
   */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { draw(); }, [layers, hour, year, inlets, selectedId, scale]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { clearTrail(); }, [canvasSize.w, canvasSize.h]);

  const handleReset = async () => {
    setPlaying(false);
    await clientRef.current?.reset();
    clearTrail();
    particlesRef.current = [];
    // Worker reset 后需一帧；主线程降级则重建
    if (usingWorker) {
      try { const f = await clientRef.current!.stepFrame(1); frameRef.current = f; draw(); } catch { /* ignore */ }
    } else {
      initSim();
    }
  };

  // ── 交互：放置 / 选择气口 ──
  const canvasToPlan = (cx: number, cy: number) => ({ x: (cx - offX) / scale, y: (cy - offY) / scale });
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!floorPlan) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = (e.clientX - rect.left) * (canvasSize.w / rect.width);
    const cy = (e.clientY - rect.top) * (canvasSize.h / rect.height);
    const { x, y } = canvasToPlan(cx, cy);
    if (placing) {
      const id = `manual-${Date.now()}`;
      const next: QiInlet = {
        id, x, y, direction: (facing + 180) % 360,
        diffusionAngle: 30, speed: 0.8, energy: 0.8, halfLife: 4,
        isOutlet: false, source: 'manual', enabled: true,
      };
      const upd = [...inlets, next];
      setInlets(upd); onInletsChange?.(upd);
      setSelectedId(id); setPlacing(false);
      return;
    }
    // 选择最近气口（阈值 30px）
    let best: string | null = null, bestD = Infinity;
    for (const it of inlets) {
      const d = Math.hypot(it.x - x, it.y - y);
      if (d < bestD) { bestD = d; best = it.id; }
    }
    setSelectedId(bestD * scale < 24 ? best : null);
  };

  const updateSelected = (patch: Partial<QiInlet>) => {
    if (!selected) return;
    const upd = inlets.map(i => i.id === selected.id ? { ...i, ...patch } : i);
    setInlets(upd); onInletsChange?.(upd);
  };
  const deleteSelected = () => {
    if (!selected) return;
    const upd = inlets.filter(i => i.id !== selected.id);
    setInlets(upd); onInletsChange?.(upd); setSelectedId(null);
  };

  // ── 渲染 ──
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !floorPlan) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvasSize.w, H = canvasSize.h;
    ctx.clearRect(0, 0, W, H);
    // B1848 热力图模式：浅灰白底（对标用户目标图「阳宅1」报告插图语言）；默认仍 CFD 深底
    ctx.fillStyle = layers.heatmap ? '#f2f1ec' : '#0a0a18';
    ctx.fillRect(0, 0, W, H);
    // 居中贴齐：后续所有图层在户型绘制区内坐标（修复粒子/热力与户型错位）
    ctx.save();
    ctx.translate(offX, offY);

    const frame = frameRef.current;
    // B1848 热力图模式（对标用户目标图「阳宅1」）：浅底+连续径向热力（无粒子/无箭头/无马赛克格感）
    if (frame && layers.heatmap) {
      const cw = frame.cellSize * scale;
      const fw = Math.min(W - offX, Math.ceil(frame.gridW * cw));
      const fh = Math.min(H - offY, Math.ceil(frame.gridH * cw));
      if (fw > 0 && fh > 0) {
        let tmp = heatTmpRef.current;
        if (!tmp || tmp.width !== fw || tmp.height !== fh) {
          tmp = document.createElement('canvas');
          tmp.width = fw; tmp.height = fh;
          heatTmpRef.current = tmp;
        }
        const tctx2 = tmp.getContext('2d');
        if (tctx2) {
          tctx2.clearRect(0, 0, fw, fh);
          const R = Math.max(6, cw * 1.6); // 连续叠加半径：1.6 格→格间无缝
          for (let gy = 0; gy < frame.gridH; gy++) {
            for (let gx = 0; gx < frame.gridW; gx++) {
              const i = gx + gy * frame.gridW;
              const p = frame.pheromone[i];
              const sp = frame.speed[i];
              const v = Math.max(p, sp * 0.6);
              if (v <= 0.015) continue;
              const cx0 = (gx + 0.5) * cw, cy0 = (gy + 0.5) * cw;
              // 经典热力色带：低=绿→中=黄→高=红（对标目标图渐变）
              const t = Math.min(1, v * 1.35);
              const rC = Math.round(255 * Math.min(1, Math.max(0, (t - 0.35) / 0.65)));
              const gC = Math.round(220 * (1 - Math.abs(t - 0.5) * 1.4) + 60 * (1 - t));
              const bC = Math.round(90 * (1 - t));
              const grad = tctx2.createRadialGradient(cx0, cy0, 0, cx0, cy0, R);
              const a0 = Math.min(0.62, v * 0.95); // B1848 复验回调：0.34/0.5→0.62/0.95（对标目标图高饱和红核）
              grad.addColorStop(0, `rgba(${rC},${gC},${bC},${a0.toFixed(3)})`);
              grad.addColorStop(1, `rgba(${rC},${gC},${bC},0)`);
              tctx2.fillStyle = grad;
              tctx2.beginPath();
              tctx2.arc(cx0, cy0, R, 0, Math.PI * 2);
              tctx2.fill();
            }
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(tmp, 0, 0);
        }
      }
    }
    // 热力场（A3：ImageData/Uint32Array 像素缓冲一次性 putImageData，替代逐格fillRect）
    if (frame) {
      if (layers.heatmap) return; // B1848：热力图模式跳过 CFD 像素块（已在上方径向渲染）
      const cw = frame.cellSize * scale;
      // 先绘到临时画布（尺寸=场区域）再带偏移合成——putImageData 不受 translate 影响
      const fw = Math.min(W - offX, Math.ceil(frame.gridW * cw));
      const fh = Math.min(H - offY, Math.ceil(frame.gridH * cw));
      if (fw > 0 && fh > 0) {
        let tmp = heatTmpRef.current;
        if (!tmp || tmp.width !== fw || tmp.height !== fh) {
          tmp = document.createElement('canvas');
          tmp.width = fw; tmp.height = fh;
          heatTmpRef.current = tmp;
        }
        const tctx2 = tmp.getContext('2d');
        if (tctx2) {
          const img = tctx2.createImageData(fw, fh);
          const data = new Uint32Array(img.data.buffer);
          data.fill(0x00000000); // 透明背景：仅覆盖场区域，不遮住居中留白
          for (let gy = 0; gy < frame.gridH; gy++) {
            for (let gx = 0; gx < frame.gridW; gx++) {
          const i = gx + gy * frame.gridW;
          const p = layers.pheromone ? frame.pheromone[i] : 0;
          const s = layers.speed ? frame.speed[i] : 0;
          if (p <= 0.02 && s <= 0.03) continue; // B1846：0.04/0.06→0.02/0.03（低密度也着色→对标图「大团连续热力」）
          // 先叠信息素层（B1202：经典热力色带——低=绿→黄→橙→高=红，对标用户参考图1；透明度上限 0.85）
          let r = 10, g = 10, b = 24;
          if (p > 0.04) {
            const aP = Math.min(0.95, p); // B1846：0.85→0.95 饱和亮色
            const [hr, hg, hb] = densityHeatColor(p);
            r += (hr - r) * aP; g += (hg - g) * aP; b += (hb - b) * aP;
          }
          // 再合成速度场层（A3：透明度上限 0.5→0.75）
          if (s > 0.06) {
            const [cr, cg, cb] = speedColor(s);
            const aS = Math.min(0.75, s * 0.75);
            r += (cr - r) * aS; g += (cg - g) * aS; b += (cb - b) * aS;
          }
          const color = 0xff000000 | ((Math.round(b) & 0xff) << 16) | ((Math.round(g) & 0xff) << 8) | (Math.round(r) & 0xff);
          const x0 = Math.round(gx * cw), y0 = Math.round(gy * cw);
          if (x0 >= fw || y0 >= fh) continue;
          const x1 = Math.min(fw, Math.round(x0 + cw + 0.5));
          const y1 = Math.min(fh, Math.round(y0 + cw + 0.5));
          for (let y = y0; y < y1; y++) {
            let idx = y * fw + x0;
            for (let x = x0; x < x1; x++) data[idx++] = color;
          }
        }
      }
          tctx2.putImageData(img, 0, 0);
          ctx.imageSmoothingEnabled = true; // B1846：热力放大插值平滑（对标图「无马赛克」）
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(tmp, 0, 0);
        }
      }
    }

    // G52 信息素粒子拖尾柔化（离屏缓冲残影渐隐 + 热点光点），替代硬马赛克观感
    if (!layers.heatmap && layers.pheromone && frame) {
      if (!trailRef.current || trailRef.current.width !== W || trailRef.current.height !== H) {
        const t = document.createElement('canvas');
        t.width = W; t.height = H;
        trailRef.current = t;
      }
      const tctx = trailRef.current.getContext('2d');
      if (tctx) {
        // 真衰减（评审 Round1 FIX-3：self-drawImage 是恒等混合，残影永不消退）——
        // destination-out 擦除 12% alpha/帧，30fps 下拖尾约 0.5s 消退
        tctx.globalCompositeOperation = 'destination-out';
        tctx.fillStyle = 'rgba(0,0,0,0.12)';
        tctx.fillRect(0, 0, W, H);
        tctx.globalCompositeOperation = 'source-over';
        tctx.globalAlpha = 1;
        const cw = frame.cellSize * scale;
        for (let gy = 0; gy < frame.gridH; gy++) {
          for (let gx = 0; gx < frame.gridW; gx++) {
            const p = frame.pheromone[gx + gy * frame.gridW];
            if (p <= 0.25) continue;
            const cx = (gx + 0.5) * cw, cy = (gy + 0.5) * cw;
            tctx.fillStyle = `rgba(160,255,230,${Math.min(0.38, (p - 0.25) * 0.45).toFixed(3)})`;
            tctx.beginPath();
            tctx.arc(cx, cy, Math.max(2, cw * 0.45), 0, Math.PI * 2);
            tctx.fill();
          }
        }
        ctx.globalAlpha = 1;
        ctx.drawImage(trailRef.current, 0, 0);
      }
    }

    // 水流层（A2：水景区域底色脉冲 + 沿速度场方向的波纹线）
    if (!layers.heatmap && layers.water) {
      const waters = (floorPlan.externalFeatures ?? []).filter(f => f.kind === 'water');
      const phase = (frame?.step ?? 0) * 0.15;
      for (const wf of waters) {
        const wcx = (wf.x + wf.width / 2) * scale;
        const wcy = (wf.y + wf.height / 2) * scale;
        const wr = (Math.max(wf.width, wf.height) / 2) * scale;
        // 底色径向渐变 + 呼吸脉冲（沿模拟步进相位）
        const pulse = 0.5 + 0.5 * Math.sin(phase);
        const g = ctx.createRadialGradient(wcx, wcy, wr * 0.1, wcx, wcy, wr);
        g.addColorStop(0, `rgba(30,140,200,${0.32 + pulse * 0.12})`);
        g.addColorStop(1, 'rgba(10,60,110,0.18)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(wcx, wcy, wr, 0, Math.PI * 2);
        ctx.fill();
        // 波纹线：speed>0.3 且位于水景半径内的格子，沿 (u,v) 速度方向画短线段序列
        if (frame) {
          const cw = frame.cellSize * scale;
          ctx.strokeStyle = `rgba(180,235,255,${0.35 + pulse * 0.3})`;
          ctx.lineWidth = 1;
          for (let gy = 0; gy < frame.gridH; gy++) {
            for (let gx = 0; gx < frame.gridW; gx++) {
              const i = gx + gy * frame.gridW;
              const s = frame.speed[i];
              if (s <= 0.3) continue;
              const cx = (gx + 0.5) * cw, cy = (gy + 0.5) * cw;
              const dx = cx - wcx, dy = cy - wcy;
              if (dx * dx + dy * dy > wr * wr) continue;
              const u = frame.u[i], v = frame.v[i];
              const len = Math.hypot(u, v);
              if (len < 1e-4) continue;
              const nx = u / len, ny = v / len;
              const seg = Math.max(3, cw * 0.7);
              ctx.beginPath();
              ctx.moveTo(cx - nx * seg / 2, cy - ny * seg / 2);
              ctx.lineTo(cx + nx * seg / 2, cy + ny * seg / 2);
              ctx.stroke();
            }
          }
        }
      }
    }

    // G52 矢量流线箭头层（替代纯马赛克）：速度场方向可视化，步进 2 稀疏采样防过密
    if (!layers.heatmap && layers.speed && frame) {
      const cw = frame.cellSize * scale;
      ctx.lineWidth = 1;
      for (let gy = 0; gy < frame.gridH; gy += 2) {
        for (let gx = 0; gx < frame.gridW; gx += 2) {
          const i = gx + gy * frame.gridW;
          const s = frame.speed[i];
          if (s <= 0.12) continue;
          const u = frame.u[i], v = frame.v[i];
          const len = Math.hypot(u, v);
          if (len < 1e-4) continue;
          const nx = u / len, ny = v / len;
          const cx = (gx + 0.5) * cw, cy = (gy + 0.5) * cw;
          const seg = Math.max(4, cw * 0.9);
          const ax = nx * seg, ay = ny * seg;
          ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.55, 0.2 + s * 0.5).toFixed(3)})`;
          // 流线线段
          ctx.beginPath();
          ctx.moveTo(cx - ax / 2, cy - ay / 2);
          ctx.lineTo(cx + ax / 2, cy + ay / 2);
          ctx.stroke();
          // 箭头头部（两翼）
          const hx = cx + ax / 2, hy = cy + ay / 2;
          const back = seg * 0.28;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx - nx * back - ny * back * 0.5, hy - ny * back + nx * back * 0.5);
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx - nx * back + ny * back * 0.5, hy - ny * back - nx * back * 0.5);
          ctx.stroke();
        }
      }
    }

    // ── B2 气流粒子层：严格户型坐标系，沿速度场推进，门窗进气口喷射 ──
    if (!layers.heatmap && layers.particles && frame && playing) {
      const P = particlesRef.current;
      const cs = frame.cellSize; // plan 单位/格
      const planW = frame.gridW * cs;
      const planH = frame.gridH * cs;
      const activeInlets = inlets.filter(i => i.enabled !== false);

      const respawn = (pt: { x: number; y: number; px: number; py: number; age: number }) => {
        const srcs = activeInlets.filter(i => !i.isOutlet);
        if (srcs.length > 0) {
          const src = srcs[Math.floor(Math.random() * srcs.length)];
          pt.x = src.x + (Math.random() - 0.5) * 12;
          pt.y = src.y + (Math.random() - 0.5) * 12;
        } else {
          pt.x = Math.random() * planW;
          pt.y = Math.random() * planH;
        }
        pt.px = pt.x; pt.py = pt.y; pt.age = 0;
      };

      // 初始化/补员：按户型面积自适应（约 300-600）
      const target = Math.min(600, Math.max(300, Math.round((planW * planH) / 900)));
      while (P.length < target) {
        const pt = { x: 0, y: 0, px: 0, py: 0, age: 0 };
        respawn(pt);
        pt.x = Math.random() * planW; pt.y = Math.random() * planH; // 首次全场散布
        P.push(pt);
      }

      // 进气口喷射：每帧按能量概率注入（门为主、窗为辅；出气口不喷）
      for (const it of activeInlets) {
        if (it.isOutlet) continue;
        if (Math.random() > it.energy * 0.45) continue;
        const pt = P[Math.floor(Math.random() * P.length)];
        pt.x = it.x + (Math.random() - 0.5) * 14;
        pt.y = it.y + (Math.random() - 0.5) * 14;
        pt.px = pt.x; pt.py = pt.y; pt.age = 0;
      }

      ctx.lineCap = 'round';
      for (const pt of P) {
        // 最近格采样速度（u/v：格单位/步）→ 位移换算 plan 单位
        const gx = Math.min(frame.gridW - 1, Math.max(0, Math.floor(pt.x / cs)));
        const gy = Math.min(frame.gridH - 1, Math.max(0, Math.floor(pt.y / cs)));
        const idx = gx + gy * frame.gridW;
        const u = frame.u[idx] ?? 0;
        const v = frame.v[idx] ?? 0;
        const spd = frame.speed[idx] ?? 0;
        pt.px = pt.x; pt.py = pt.y;
        pt.x += u * cs * 0.35;
        pt.y += v * cs * 0.35;

        // 出界或陷入静止区（墙体）→ 重生
        pt.age += spd > 0.03 ? 1 : 4;
        if (pt.x < 0 || pt.x > planW || pt.y < 0 || pt.y > planH || pt.age > 150) {
          respawn(pt);
          continue;
        }

        // 渲染：流动线段（青金调，透明度随速度）
        const [cr, cg, cb] = particleColor(spd);
        const alpha = 0.22 + Math.min(0.55, spd * 0.6);
        ctx.strokeStyle = `rgba(${cr},${cg},${cb},${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pt.px * scale, pt.py * scale);
        ctx.lineTo(pt.x * scale, pt.y * scale);
        ctx.stroke();
      }
    }

    // 户型墙体
    ctx.strokeStyle = 'rgba(200,210,240,0.55)';
    ctx.lineWidth = 1.5;
    if (floorPlan.walls && floorPlan.walls.length) {
      for (const w of floorPlan.walls) {
        ctx.beginPath();
        ctx.moveTo(w.x1 * scale, w.y1 * scale);
        ctx.lineTo(w.x2 * scale, w.y2 * scale);
        ctx.stroke();
      }
    } else {
      for (const r of floorPlan.rooms) {
        ctx.strokeRect(r.x * scale, r.y * scale, r.width * scale, r.height * scale);
      }
    }

    // 房间标签（B3 可视化：厨=暖橙、卫=冰蓝，其余灰；帮助确认模拟与户型对齐）
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'center';
    for (const r of floorPlan.rooms) {
      if (r.width * scale < 36 || r.height * scale < 18) continue;
      ctx.fillStyle = isHeatRoom(r.type)
        ? 'rgba(251,146,60,0.6)'
        : isWetRoom(r.type)
          ? 'rgba(125,211,252,0.55)'
          : 'rgba(148,163,184,0.42)';
      ctx.fillText(r.name || r.type, (r.x + r.width / 2) * scale, (r.y + r.height / 2) * scale);
    }
    ctx.textAlign = 'left';

    // 采光带
    if (layers.light) {
      const az = 90 + ((hour - 6) / 12) * 180; // 6h东→12h南→18h西
      const rad = (az * Math.PI) / 180;
      const dx = Math.sin(rad), dy = -Math.cos(rad);
      const cx = W / 2, cy = H / 2;
      const grad = ctx.createLinearGradient(cx - dx * W, cy - dy * H, cx + dx * W, cy + dy * H);
      grad.addColorStop(0, 'rgba(255,225,120,0.28)');
      grad.addColorStop(0.5, 'rgba(255,235,160,0.08)');
      grad.addColorStop(1, 'rgba(30,40,80,0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // 九宫飞星（G53 三层飞星盘：运星盘/年星盘/流月盘，真三元九运）
    if (layers.jiugong) {
      const pan = buildSanYuanPan(year, month);
      const panView = panLayer === 'yun'
        ? { star: pan.yunStar, grid: pan.yunPan, title: `运星盘 ${pan.yunStar}${STAR_NAMES[pan.yunStar]}` }
        : panLayer === 'year'
          ? { star: pan.yearStar, grid: pan.yearPan, title: `年星盘 ${pan.yearStar}${STAR_NAMES[pan.yearStar]}` }
          : { star: pan.monthStar, grid: pan.monthPan, title: `流月盘 ${pan.monthStar}${STAR_NAMES[pan.monthStar]}` };
      const gw = (floorPlan.dimensions.width * scale) / 3;
      const gh = (floorPlan.dimensions.height * scale) / 3;
      ctx.strokeStyle = 'rgba(180,160,255,0.35)';
      ctx.lineWidth = 1;
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const star = panView.grid[r][c];
          const x = c * gw, y = r * gh;
          ctx.strokeRect(x, y, gw, gh);
          // 入中格（中宫）高亮描边 + 层标题角标
          if (r === 1 && c === 1) {
            ctx.strokeStyle = 'rgba(255,220,120,0.8)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, y + 1, gw - 2, gh - 2);
            ctx.lineWidth = 1;
            ctx.strokeStyle = 'rgba(180,160,255,0.35)';
            ctx.font = '10px sans-serif';
            ctx.fillStyle = 'rgba(255,220,120,0.85)';
            ctx.fillText(panView.title, x + gw / 2, y + 12);
            ctx.font = '13px sans-serif';
          }
          ctx.fillStyle = star === 5 || star === 2 ? 'rgba(255,140,140,0.9)' : (star === 8 || star === 9 || star === 1 || star === 6 ? 'rgba(160,255,190,0.9)' : 'rgba(200,200,220,0.75)');
          ctx.fillText(`${star} ${STAR_NAMES[star]}`, x + gw / 2, y + gh / 2 + 4);
          ctx.fillStyle = 'rgba(150,150,190,0.55)';
          ctx.font = '10px sans-serif';
          ctx.fillText(PALACE_NAMES[r][c], x + gw / 2, y + gh - 6);
          ctx.font = '13px sans-serif';
        }
      }
      ctx.textAlign = 'left';
    }

    // 气口标记
    if (layers.inlets) {
      for (const it of inlets) {
        const px = it.x * scale, py = it.y * scale;
        const isSel = it.id === selectedId;
        ctx.beginPath();
        ctx.arc(px, py, isSel ? 8 : 6, 0, Math.PI * 2);
        ctx.fillStyle = it.isOutlet ? 'rgba(120,180,255,0.9)' : 'rgba(255,180,90,0.95)';
        ctx.fill();
        if (isSel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
        // 朝向箭头
        const rad = ((it.direction) * Math.PI) / 180;
        const ax = Math.sin(rad), ay = -Math.cos(rad);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + ax * 16, py + ay * 16);
        ctx.strokeStyle = it.isOutlet ? 'rgba(120,180,255,0.9)' : 'rgba(255,180,90,0.95)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.restore();
  }, [floorPlan, scale, layers, hour, year, inlets, selectedId, canvasSize, offX, offY, playing]);

  // 每次渲染同步最新 draw 到 ref（loop/initSim 通过 ref 调用，规避 stale closure）
  useEffect(() => { drawRef.current = draw; }, [draw]);

  if (!floorPlan) {
    return (
      <div className="glass-card rounded-xl p-6 flex-1 min-h-0 flex items-center justify-center text-slate-500 text-sm">
        请先在「平面图」上传或绘制户型，再进行气场模拟
      </div>
    );
  }

  const Toggle = ({ k, label, icon }: { k: keyof typeof layers; label: string; icon: React.ReactNode }) => (
    <button
      onClick={() => setLayers(s => ({ ...s, [k]: !s[k] }))}
      className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors ${layers[k] ? 'bg-emerald-900/50 text-emerald-300 border-emerald-500/40' : 'bg-[#12122a] text-slate-500 border-[#2a2a4e]'}`}
    >
      {icon}{label}
    </button>
  );

  return (
    <div className="glass-card rounded-xl p-2 flex-1 min-h-0 overflow-auto flex flex-col gap-2">
      {/* 控制条 */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setPlaying(p => !p)}
          disabled={!ready}
          className="flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium bg-gradient-to-r from-emerald-700 to-teal-700 text-white disabled:opacity-40 cursor-pointer"
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {playing ? '暂停' : '播放'}
        </button>
        <button onClick={handleReset} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs bg-[#1a1a2e] text-slate-300 border border-[#2a2a4e] cursor-pointer">
          <RotateCcw className="w-3.5 h-3.5" />重置
        </button>
        <button
          onClick={() => setPlacing(p => !p)}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs border cursor-pointer ${placing ? 'bg-orange-900/50 text-orange-300 border-orange-500/40' : 'bg-[#1a1a2e] text-slate-300 border-[#2a2a4e]'}`}
        >
          <Plus className="w-3.5 h-3.5" />{placing ? '点击放置气口…' : '添加气口'}
        </button>
        <span className="text-[10px] text-slate-500">{ready ? (usingWorker ? 'Worker 计算' : '主线程计算') : '初始化…'}</span>
        <span className="text-[10px] text-slate-500">粒子 {particleCount}（按户型面积自适应）</span>
      </div>

      {/* 图层开关 */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Toggle k="heatmap" label="热力图" icon={<Thermometer className="w-3 h-3" />} />
        <Toggle k="speed" label="速度场" icon={<Wind className="w-3 h-3" />} />
        <Toggle k="pheromone" label="信息素" icon={<Droplets className="w-3 h-3" />} />
        <Toggle k="particles" label="气流粒子" icon={<Sparkles className="w-3 h-3" />} />
        <Toggle k="water" label="水流" icon={<Waves className="w-3 h-3" />} />
        <Toggle k="inlets" label="气口" icon={<Plus className="w-3 h-3" />} />
        <Toggle k="light" label="采光" icon={<Sun className="w-3 h-3" />} />
        <Toggle k="jiugong" label="九宫" icon={<Grid3x3 className="w-3 h-3" />} />
        {layers.light && (
          <label className="flex items-center gap-1 text-[11px] text-slate-400 ml-2">
            时辰
            <input type="range" min={6} max={18} value={hour} onChange={e => setHour(Number(e.target.value))} className="w-24" />
            <span className="text-amber-300 w-9">{hour}:00</span>
          </label>
        )}
        {layers.jiugong && (
          <label className="flex items-center gap-1 text-[11px] text-slate-400 ml-2">
            流年
            <input type="number" value={year} onChange={e => setYear(Number(e.target.value))} className="w-16 bg-[#12122a] border border-[#2a2a4e] rounded px-1 text-slate-200" />
          </label>
        )}
        {layers.jiugong && (
          <>
            <label className="flex items-center gap-1 text-[11px] text-slate-400 ml-2">
              流月
              <input type="number" min={1} max={12} value={month} onChange={e => setMonth(Math.max(1, Math.min(12, Number(e.target.value) || 1)))} className="w-12 bg-[#12122a] border border-[#2a2a4e] rounded px-1 text-slate-200" />
            </label>
            <div className="flex items-center gap-1 text-[11px] ml-1">
              {(['yun', 'year', 'month'] as const).map(k => (
                <button
                  key={k}
                  onClick={() => setPanLayer(k)}
                  className={`px-1.5 py-0.5 rounded border cursor-pointer ${panLayer === k ? 'bg-[#2a2a4e] text-amber-200 border-amber-300/50' : 'bg-[#12122a] text-slate-400 border-[#2a2a4e]'}`}
                >
                  {k === 'yun' ? '运' : k === 'year' ? '年' : '月'}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 画布（G52：容器自适应尺寸，宽跟随容器、高按户型比例 clamp） */}
      <div ref={containerRef} className="w-full relative">
        <canvas
          ref={canvasRef}
          width={canvasSize.w}
          height={canvasSize.h}
          onClick={handleCanvasClick}
          data-report-capture="yang_qifield:气场模拟热力图（速度场+信息素驻留+流线箭头）"
          className={`w-full rounded-lg border border-[#2a2a4e] ${placing ? 'cursor-crosshair' : 'cursor-pointer'}`}
          style={{ background: layers.heatmap ? '#f2f1ec' : '#0a0a18', maxHeight: CANVAS_MAX_H }}
        />
      </div>

      {/* 选中气口参数 */}
      {selected ? (
        <div className="bg-[#0d0d1f] rounded-lg p-2.5 border border-[#2a2a4e] flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-200">
              {selected.source === 'door' ? '门·进气口' : selected.source === 'window' ? '窗·出气口' : '手动气口'}
              <span className="text-slate-500 ml-2">({Math.round(selected.x)},{Math.round(selected.y)})</span>
            </span>
            <div className="flex items-center gap-2">
              <button onClick={() => updateSelected({ isOutlet: !selected.isOutlet })} className="text-[11px] px-2 py-0.5 rounded bg-[#1a1a2e] text-slate-300 border border-[#2a2a4e] cursor-pointer">
                {selected.isOutlet ? '切为进气' : '切为出气'}
              </button>
              <button onClick={deleteSelected} className="text-red-400 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            <Slider label="朝向" min={0} max={359} step={1} value={selected.direction} unit="°" onChange={v => updateSelected({ direction: v })} />
            <Slider label="扩散角度" min={5} max={90} step={1} value={selected.diffusionAngle} unit="°" onChange={v => updateSelected({ diffusionAngle: v })} />
            <Slider label="气速" min={0.1} max={2} step={0.1} value={selected.speed} onChange={v => updateSelected({ speed: v })} />
            <Slider label="能量强度" min={0.1} max={1} step={0.05} value={selected.energy} onChange={v => updateSelected({ energy: v })} />
            <Slider label="消散周期" min={0.5} max={12} step={0.5} value={selected.halfLife} unit="s" onChange={v => updateSelected({ halfLife: v })} />
          </div>
        </div>
      ) : (
        <div className="text-[11px] text-slate-500 px-1">点击画布上的气口以调节参数，或「添加气口」后点击放置。橙点=进气口，蓝点=出气口。</div>
      )}
    </div>
  );
}

function Slider({ label, min, max, step, value, unit, onChange }: {
  label: string; min: number; max: number; step: number; value: number; unit?: string; onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-[11px] text-slate-400">
      <span className="w-14 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} className="flex-1" />
      <span className="w-12 text-right text-slate-200">{value}{unit || ''}</span>
    </label>
  );
}
