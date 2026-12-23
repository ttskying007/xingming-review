/**
 * P0 剖面图可视化 — 龙脉纵剖面 + 穴场横剖面
 *
 * 在穴位处生成两张 Canvas 高程剖面图：
 * 1. 龙脉纵剖面：沿主龙脉路径采样高程，展示起伏行度 + 过峡位置 + 穴位落点
 * 2. 穴场横剖面：过穴位、垂直于坐向的横切线（青龙—白虎方向），展示左右砂手护卫
 *
 * 架构位置：src/components/visualizations/XueCrossSectionChart.tsx
 */

import { useRef, useEffect, useCallback } from 'react';
import type { DEMGrid } from '../../engine/fengshui/yin/terrain';

export interface XueCrossSectionChartProps {
  dem: DEMGrid;
  /** 穴位坐标 [lat, lng] */
  xueCoord: [number, number];
  /** 朝向度数（0=北 顺时针） */
  facing?: number;
  /** 主龙脉路径 [lat, lng][] */
  veinPath?: [number, number][];
  /** 过峡位置 [lat, lng][] */
  gorges?: [number, number][];
  className?: string;
}

// ─── DEM 双线性插值采样 ───────────────────

function sampleElevation(dem: DEMGrid, lat: number, lng: number): number | null {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) return null;
  const fx = ((lng - minLng) / (maxLng - minLng)) * (dem.width - 1);
  const fy = ((maxLat - lat) / (maxLat - minLat)) * (dem.height - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(x0 + 1, dem.width - 1), y1 = Math.min(y0 + 1, dem.height - 1);
  const tx = fx - x0, ty = fy - y0;
  const v00 = dem.data[y0 * dem.width + x0];
  const v10 = dem.data[y0 * dem.width + x1];
  const v01 = dem.data[y1 * dem.width + x0];
  const v11 = dem.data[y1 * dem.width + x1];
  if ([v00, v10, v01, v11].some(v => isNaN(v) || !isFinite(v))) return null;
  return v00 * (1 - tx) * (1 - ty) + v10 * tx * (1 - ty) + v01 * (1 - tx) * ty + v11 * tx * ty;
}

/** 两点间大致距离（米） */
function distanceM(a: [number, number], b: [number, number]): number {
  const dLat = (b[0] - a[0]) * 111000;
  const dLng = (b[1] - a[1]) * 111000 * Math.cos(a[0] * Math.PI / 180);
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

// ─── 剖面绘制核心 ─────────────────────────

interface ProfileMarker {
  /** 距离起点的比例 0~1 */
  t: number;
  label: string;
  color: string;
}

function drawProfile(
  canvas: HTMLCanvasElement,
  samples: { dist: number; elev: number }[],
  markers: ProfileMarker[],
  title: string,
  leftLabel: string,
  rightLabel: string,
) {
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 300;
  const H = canvas.clientHeight || 130;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, W, H);

  const padL = 34, padR = 8, padT = 18, padB = 16;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  // 背景
  ctx.fillStyle = 'rgba(15,23,42,0.6)';
  ctx.fillRect(0, 0, W, H);

  if (samples.length < 2) {
    ctx.fillStyle = '#64748b';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('剖面数据不足', W / 2, H / 2);
    return;
  }

  const totalDist = samples[samples.length - 1].dist;
  let eMin = Infinity, eMax = -Infinity;
  for (const s of samples) {
    if (s.elev < eMin) eMin = s.elev;
    if (s.elev > eMax) eMax = s.elev;
  }
  const range = Math.max(eMax - eMin, 10);
  eMin -= range * 0.1;
  eMax += range * 0.1;

  const toX = (dist: number) => padL + (dist / Math.max(totalDist, 1)) * plotW;
  const toY = (elev: number) => padT + (1 - (elev - eMin) / (eMax - eMin)) * plotH;

  // 网格线 + 高程刻度
  ctx.strokeStyle = 'rgba(100,116,139,0.2)';
  ctx.fillStyle = '#64748b';
  ctx.font = '8px sans-serif';
  ctx.textAlign = 'right';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 3; i++) {
    const e = eMin + ((eMax - eMin) * i) / 3;
    const y = toY(e);
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(W - padR, y);
    ctx.stroke();
    ctx.fillText(`${Math.round(e)}m`, padL - 3, y + 2.5);
  }

  // 高程剖面填充（渐变）
  const grad = ctx.createLinearGradient(0, padT, 0, H - padB);
  grad.addColorStop(0, 'rgba(245,158,11,0.55)');
  grad.addColorStop(0.6, 'rgba(139,115,85,0.35)');
  grad.addColorStop(1, 'rgba(45,80,22,0.25)');
  ctx.beginPath();
  ctx.moveTo(toX(samples[0].dist), H - padB);
  for (const s of samples) ctx.lineTo(toX(s.dist), toY(s.elev));
  ctx.lineTo(toX(samples[samples.length - 1].dist), H - padB);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // 剖面轮廓线
  ctx.beginPath();
  for (let i = 0; i < samples.length; i++) {
    const x = toX(samples[i].dist), y = toY(samples[i].elev);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 标记（过峡/穴位等）
  for (const m of markers) {
    const dist = m.t * totalDist;
    // 找最近样本的高程
    let nearest = samples[0];
    for (const s of samples) {
      if (Math.abs(s.dist - dist) < Math.abs(nearest.dist - dist)) nearest = s;
    }
    const x = toX(dist), y = toY(nearest.elev);
    // 垂直虚线
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, H - padB);
    ctx.stroke();
    ctx.setLineDash([]);
    // 圆点
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = m.color;
    ctx.fill();
    // 标签
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(m.label, Math.min(Math.max(x, padL + 12), W - padR - 12), y - 6);
  }

  // 标题 + 端点方向标注
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, padL, 11);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '8px sans-serif';
  ctx.fillText(leftLabel, padL, H - 4);
  ctx.textAlign = 'right';
  ctx.fillText(rightLabel, W - padR, H - 4);
  // 总距离
  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748b';
  ctx.fillText(`全长 ${totalDist >= 1000 ? (totalDist / 1000).toFixed(1) + 'km' : Math.round(totalDist) + 'm'}`, W - padR, 11);
}

// ─── 组件 ─────────────────────────────────

export default function XueCrossSectionChart({
  dem, xueCoord, facing = 180, veinPath, gorges = [], className = '',
}: XueCrossSectionChartProps) {
  const veinCanvasRef = useRef<HTMLCanvasElement>(null);
  const crossCanvasRef = useRef<HTMLCanvasElement>(null);

  const render = useCallback(() => {
    // ── 1. 龙脉纵剖面（沿主脉路径） ──
    if (veinCanvasRef.current) {
      if (veinPath && veinPath.length >= 2) {
        // 沿路径累计距离采样（路径点之间再插值细分）
        const samples: { dist: number; elev: number }[] = [];
        let acc = 0;
        for (let i = 0; i < veinPath.length; i++) {
          if (i > 0) acc += distanceM(veinPath[i - 1], veinPath[i]);
          // 每段细分4点
          if (i > 0) {
            for (let k = 1; k <= 3; k++) {
              const t = k / 4;
              const lat = veinPath[i - 1][0] + (veinPath[i][0] - veinPath[i - 1][0]) * t;
              const lng = veinPath[i - 1][1] + (veinPath[i][1] - veinPath[i - 1][1]) * t;
              const e = sampleElevation(dem, lat, lng);
              if (e != null) {
                const segLen = distanceM(veinPath[i - 1], veinPath[i]);
                samples.push({ dist: acc - segLen + segLen * t, elev: e });
              }
            }
          }
          const e = sampleElevation(dem, veinPath[i][0], veinPath[i][1]);
          if (e != null) samples.push({ dist: acc, elev: e });
        }
        samples.sort((a, b) => a.dist - b.dist);
        const totalDist = acc || 1;

        // 过峡标记（投影到路径最近点的距离比例）
        const markers: ProfileMarker[] = gorges.map((g, gi) => {
          let bestT = 0, bestD = Infinity, cum = 0;
          for (let i = 0; i < veinPath.length; i++) {
            if (i > 0) cum += distanceM(veinPath[i - 1], veinPath[i]);
            const d = distanceM(veinPath[i], g);
            if (d < bestD) { bestD = d; bestT = cum / totalDist; }
          }
          return { t: bestT, label: `过峡${gi + 1}`, color: '#facc15' };
        });
        // 穴位标记（路径终点附近）
        {
          let bestT = 1, bestD = Infinity, cum = 0;
          for (let i = 0; i < veinPath.length; i++) {
            if (i > 0) cum += distanceM(veinPath[i - 1], veinPath[i]);
            const d = distanceM(veinPath[i], xueCoord);
            if (d < bestD) { bestD = d; bestT = cum / totalDist; }
          }
          markers.push({ t: bestT, label: '穴位', color: '#ef4444' });
        }
        drawProfile(veinCanvasRef.current, samples, markers, '龙脉纵剖面（来龙行度）', '祖山端', '穴位端');
      } else {
        drawProfile(veinCanvasRef.current, [], [], '龙脉纵剖面', '', '');
      }
    }

    // ── 2. 穴场横剖面（垂直坐向：青龙—白虎） ──
    if (crossCanvasRef.current) {
      const [minLng, minLat, maxLng, maxLat] = dem.bbox;
      // 半宽取 bbox 短边的 35%
      const halfSpanM = Math.min((maxLng - minLng) * 111000 * Math.cos(xueCoord[0] * Math.PI / 180), (maxLat - minLat) * 111000) * 0.35;
      // 垂直于朝向的方向（朝向+90° = 白虎侧，-90° = 青龙侧）
      const perpRad = (facing + 90) * Math.PI / 180;
      const N = 120;
      const samples: { dist: number; elev: number }[] = [];
      for (let i = 0; i <= N; i++) {
        const s = (i / N) * 2 - 1; // -1(青龙) ~ +1(白虎)
        const dM = s * halfSpanM;
        const lat = xueCoord[0] + (dM * Math.cos(perpRad)) / 111000;
        const lng = xueCoord[1] + (dM * Math.sin(perpRad)) / (111000 * Math.cos(xueCoord[0] * Math.PI / 180));
        const e = sampleElevation(dem, lat, lng);
        if (e != null) samples.push({ dist: (s + 1) * halfSpanM, elev: e });
      }
      const markers: ProfileMarker[] = [{ t: 0.5, label: '穴位', color: '#ef4444' }];
      drawProfile(crossCanvasRef.current, samples, markers, '穴场横剖面（砂手护卫）', '← 青龙', '白虎 →');
    }
  }, [dem, xueCoord, facing, veinPath, gorges]);

  useEffect(() => {
    render();
    // 容器尺寸变化时重绘
    const obs = new ResizeObserver(() => render());
    if (veinCanvasRef.current?.parentElement) obs.observe(veinCanvasRef.current.parentElement);
    return () => obs.disconnect();
  }, [render]);

  return (
    <div className={`space-y-1.5 ${className}`}>
      <canvas ref={veinCanvasRef} className="w-full h-[130px] rounded" />
      <canvas ref={crossCanvasRef} className="w-full h-[130px] rounded" />
      <p className="text-[11px] text-slate-500 leading-relaxed">
        纵剖面沿主龙脉路径采样，黄点为过峡（束气之处）；横剖面过穴位垂直坐向切开，两侧隆起即青龙白虎砂手。
      </p>
    </div>
  );
}
