/**
 * DragonFlythrough — 龙脉飞行巡览解说（V2.2）
 *
 * 相机沿龙脉脊线关键帧飞行：太祖山→（开帐/过峡/束咽/剥换）→入首→穴位。
 * 每关键点暂停并弹出解说卡（术语库 K.2 内容懒加载），带播放控制条
 * （播放/暂停/上一站/下一站/退出）。由 Terrain3DView 以覆盖层单点挂载。
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { DragonVein, DragonVeinFeatures } from '../../engine/fengshui/types';
import type { FengshuiTerm } from '../../engine/fengshui/knowledge/types';
import { emitTermClick } from './fs_event_bus';
import { renderLuopan } from './luopan_canvas_core';

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

interface FlythroughStop {
  key: string;
  name: string;
  position: [number, number]; // [lat, lng]
  termId?: string;
  note?: string; // 站点附加说明（无术语时的兜底解说）
}

interface DragonFlythroughProps {
  /** maplibregl.Map 实例（mapLoaded 后传入） */
  map: any | null;
  /** 主龙脉（path 从高到低，末端近穴） */
  dragonVein?: DragonVein | null;
  dragonFeatures?: DragonVeinFeatures | null;
  /** 穴位坐标 [lat, lng] */
  xuePoint?: [number, number] | null;
}

const FLY_MS = 2600;   // 单段飞行时长
const DWELL_MS = 5000; // 关键点驻留（自动播放时）
const HUD_SIZE = 110;  // HUD 角标罗盘边长（px，同款 luopan_canvas_core 盘面）

/** A→B 方位角（度），用作飞行段的相机 bearing */
function bearingDeg(from: [number, number], to: [number, number]): number {
  const lat1 = from[0] * Math.PI / 180;
  const lat2 = to[0] * Math.PI / 180;
  const dLng = (to[1] - from[1]) * Math.PI / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
}

// ═══════════════════════════════════════
// 组件
// ═══════════════════════════════════════

export default function DragonFlythrough({ map, dragonVein, dragonFeatures, xuePoint }: DragonFlythroughProps) {
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const getTermRef = useRef<((id: string) => FengshuiTerm | undefined) | null>(null);
  const [termsReady, setTermsReady] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // HUD 角标罗盘：盘面随相机 bearing 反向旋转（盘上北始终指向真北）
  const hudCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [bearing, setBearing] = useState(0);

  // ── 关键帧站点：来龙起点→太祖→父母→开帐→过峡→束咽→入首→穴位 ──
  const stops = useMemo<FlythroughStop[]>(() => {
    const list: FlythroughStop[] = [];
    const path = dragonVein?.path ?? [];
    const f = dragonFeatures ?? undefined;

    if (f?.ancestorMountain) {
      list.push({ key: 'taizu', name: '太祖山', position: f.ancestorMountain, termId: 'dragon_taizu' });
    } else if (path.length >= 2) {
      // 无祖山特征时以脊线起点（最高端）作为来龙起点
      list.push({ key: 'origin', name: '来龙起点', position: path[0], termId: 'dragon_taizu', note: '脊线最高端，龙脉发源之处。' });
    }
    const lesser = (f as any)?.lesserAncestorMountain as [number, number] | undefined;
    if (lesser) list.push({ key: 'shaozu', name: '少祖山', position: lesser, termId: 'dragon_shaozu' });
    if (f?.parentMountain) list.push({ key: 'fumu', name: '父母山', position: f.parentMountain, termId: 'dragon_fumu' });
    const curtainCs = f?.curtainSpread;
    if (curtainCs) list.push({ key: 'kaizhang', name: '开帐', position: Array.isArray(curtainCs) ? curtainCs : curtainCs.pos, termId: 'dragon_kaizhang' });
    const gorge = f?.gorge ?? dragonVein?.gorges?.[0];
    if (gorge) list.push({ key: 'guoxia', name: '过峡', position: gorge, termId: 'dragon_guoxia' });
    if (f?.constriction) list.push({ key: 'shuqi', name: '束咽', position: f.constriction, termId: 'dragon_shuqi' });
    if (path.length >= 4) {
      // 入首段：距末端约 15% 处
      const i = Math.max(1, Math.floor(path.length * 0.85));
      list.push({ key: 'rushou', name: '入首', position: path[i], termId: 'dragon_rushou' });
    }
    if (xuePoint) list.push({ key: 'xue', name: '穴位', position: xuePoint, termId: 'xue_taijiyun' });
    return list;
  }, [dragonVein, dragonFeatures, xuePoint]);

  // ── 激活时懒加载术语库（K.3 独立 chunk） ──
  useEffect(() => {
    if (!active || getTermRef.current) return;
    let cancelled = false;
    import('../../engine/fengshui/knowledge').then(mod => {
      if (cancelled) return;
      getTermRef.current = mod.getTermById;
      setTermsReady(true);
    }).catch(() => { /* 术语库加载失败仅无解说，不阻塞飞行 */ });
    return () => { cancelled = true; };
  }, [active]);

  // ── 相机飞行到第 index 站 ──
  useEffect(() => {
    if (!active || !map || stops.length === 0) return;
    const stop = stops[Math.min(index, stops.length - 1)];
    const prev = index > 0 ? stops[index - 1] : null;
    const bearing = prev ? bearingDeg(prev.position, stop.position) : 0;
    try {
      map.flyTo({
        center: [stop.position[1], stop.position[0]],
        zoom: stop.key === 'xue' ? 15.5 : 14.5,
        pitch: 62,
        bearing,
        duration: FLY_MS,
        essential: true,
      });
    } catch { /* flyTo 失败不阻塞 */ }
  }, [active, map, index, stops]);

  // ── 自动播放：飞行+驻留后前进 ──
  useEffect(() => {
    if (!active || !playing) return;
    if (index >= stops.length - 1) { setPlaying(false); return; }
    timerRef.current = setTimeout(() => setIndex(i => Math.min(i + 1, stops.length - 1)), FLY_MS + DWELL_MS);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [active, playing, index, stops.length]);

  // 卸载清理
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  // ── HUD 罗盘：bearing 跟踪（激活期监听地图 rotate） ──
  useEffect(() => {
    if (!active || !map) return;
    const sync = () => { try { setBearing(map.getBearing?.() ?? 0); } catch { /* 不阻塞 */ } };
    sync();
    try { map.on?.('rotate', sync); } catch { /* 不阻塞 */ }
    return () => { try { map.off?.('rotate', sync); } catch { /* 不阻塞 */ } };
  }, [active, map]);

  // ── HUD 罗盘：激活时离屏绘盘面一次（旋转只动 CSS transform，不重绘） ──
  useEffect(() => {
    if (!active) return;
    const canvas = hudCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = HUD_SIZE * dpr;
    canvas.height = HUD_SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderLuopan(ctx, {
      size: HUD_SIZE, zoom: 0.8, degree: 0,
      sitting: '子', facing: '午', background: 'transparent',
    });
  }, [active]);

  if (stops.length < 2) return null; // 站点不足不提供巡览

  // ── 未激活：入口按钮 ──
  if (!active) {
    return (
      <button
        onClick={() => { setActive(true); setIndex(0); setPlaying(true); }}
        title="沿龙脉关键点飞行巡览"
        style={{
          position: 'absolute', top: 8, left: 8, zIndex: 10,
          padding: '4px 12px', borderRadius: 6, cursor: 'pointer',
          background: 'rgba(15,23,42,0.85)', border: '1px solid rgba(245,158,11,0.4)',
          color: '#fbbf24', fontSize: 11, fontWeight: 600, transition: 'all 0.2s',
        }}
      >
        🐉 飞行巡览
      </button>
    );
  }

  const stop = stops[Math.min(index, stops.length - 1)];
  const term = stop.termId && termsReady ? getTermRef.current?.(stop.termId) : undefined;

  const ctrlBtn: CSSProperties = {
    padding: '4px 10px', borderRadius: 6, cursor: 'pointer',
    background: 'rgba(15,23,42,0.9)', border: '1px solid rgba(42,42,78,0.6)',
    color: '#e2e8f0', fontSize: 12,
  };

  // ── 激活：解说卡 + 控制条（底部居中覆盖层）+ HUD 角标罗盘 ──
  return (
    <>
    {/* HUD 角标罗盘：盘面随相机 bearing 反旋，顶部固定▲=相机航向 */}
    <div style={{
      position: 'absolute', top: 8, right: 8, zIndex: 20,
      width: HUD_SIZE, height: HUD_SIZE, pointerEvents: 'none',
    }}>
      <canvas
        ref={hudCanvasRef}
        style={{
          width: HUD_SIZE, height: HUD_SIZE, display: 'block',
          transform: `rotate(${-bearing}deg)`, transition: 'transform 0.2s linear',
          filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.6))',
        }}
      />
      <div style={{
        position: 'absolute', top: -2, left: '50%', transform: 'translateX(-50%)',
        color: '#fbbf24', fontSize: 12, lineHeight: 1, textShadow: '0 1px 3px rgba(0,0,0,0.9)',
      }}>▲</div>
      <div style={{
        position: 'absolute', bottom: -14, left: '50%', transform: 'translateX(-50%)',
        color: '#94a3b8', fontSize: 9, whiteSpace: 'nowrap', textShadow: '0 1px 2px rgba(0,0,0,0.9)',
      }}>航向 {((bearing % 360) + 360) % 360 | 0}°</div>
    </div>
    <div style={{
      position: 'absolute', bottom: 28, left: '50%', transform: 'translateX(-50%)',
      zIndex: 20, width: 'min(420px, 92%)', pointerEvents: 'auto',
    }}>
      <div style={{
        background: 'rgba(15,23,42,0.92)', border: '1px solid rgba(245,158,11,0.35)',
        borderRadius: 10, padding: '10px 14px', backdropFilter: 'blur(6px)',
        boxShadow: '0 6px 20px rgba(0,0,0,0.5)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <div style={{ color: '#fbbf24', fontSize: 13, fontWeight: 700 }}>
            🐉 {stop.name}
            <span style={{ color: '#64748b', fontSize: 10, fontWeight: 400, marginLeft: 8 }}>
              第 {Math.min(index, stops.length - 1) + 1} / {stops.length} 站
            </span>
          </div>
          <button
            onClick={() => { setActive(false); setPlaying(false); }}
            title="退出巡览"
            style={{ ...ctrlBtn, padding: '2px 8px', fontSize: 11 }}
          >✕</button>
        </div>

        {/* 解说内容：术语定义 + 吉凶断法 + 出处 */}
        <div style={{ color: '#cbd5e1', fontSize: 11, lineHeight: 1.6, maxHeight: 110, overflowY: 'auto' }}>
          {term ? (
            <>
              <div>{term.definition}</div>
              <div style={{ color: '#94a3b8', marginTop: 4 }}>断法：{term.judgement}</div>
              <div style={{ color: '#64748b', fontSize: 10, marginTop: 4 }}>
                出处：{term.source}
                {stop.termId && (
                  <button
                    onClick={() => emitTermClick(stop.termId as string)}
                    style={{ marginLeft: 8, background: 'none', border: 'none', color: '#38bdf8', fontSize: 10, cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                  >查看详解</button>
                )}
              </div>
            </>
          ) : (
            <div>{stop.note ?? (termsReady ? '暂无术语解说。' : '解说加载中...')}</div>
          )}
        </div>

        {/* 播放控制条 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
          <button
            onClick={() => { setPlaying(false); setIndex(i => Math.max(0, i - 1)); }}
            disabled={index <= 0}
            style={{ ...ctrlBtn, opacity: index <= 0 ? 0.4 : 1 }}
            title="上一站"
          >⏮</button>
          <button
            onClick={() => setPlaying(p => !p)}
            style={{ ...ctrlBtn, background: playing ? 'rgba(245,158,11,0.25)' : ctrlBtn.background, color: playing ? '#fbbf24' : '#e2e8f0' }}
            title={playing ? '暂停' : '播放'}
          >{playing ? '⏸' : '▶'}</button>
          <button
            onClick={() => { setPlaying(false); setIndex(i => Math.min(stops.length - 1, i + 1)); }}
            disabled={index >= stops.length - 1}
            style={{ ...ctrlBtn, opacity: index >= stops.length - 1 ? 0.4 : 1 }}
            title="下一站"
          >⏭</button>
          {/* 进度点 */}
          <div style={{ display: 'flex', gap: 4, marginLeft: 'auto' }}>
            {stops.map((s, i) => (
              <button
                key={s.key}
                onClick={() => { setPlaying(false); setIndex(i); }}
                title={s.name}
                style={{
                  width: 8, height: 8, borderRadius: '50%', padding: 0, cursor: 'pointer',
                  border: 'none', background: i === index ? '#fbbf24' : 'rgba(148,163,184,0.4)',
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
