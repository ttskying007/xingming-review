/**
 * 阳宅地图中心叠加层 — 罗盘 + 神煞方位 + 九宫格 + 门向标识
 *
 * 在地图中心叠加显示：
 *   1. 大尺寸罗盘（TerrainLuopanOverlay 33层）
 *   2. 罗盘外侧流年神煞方位标注（太岁/岁破/三煞/五黄/十二神煞/布杀/飞星/外煞）
 *   3. 九宫格半透明叠加（运星/山星/向星 + 流年飞星）
 *   4. 门向/气口方向箭头
 */

import React, { useMemo, useRef, useState } from 'react';
import { renderLuopanSVG } from './TerrainLuopanOverlay';
import { useLuopanRotation } from '../../hooks/useLuopanRotation';
import ProfessionalLuopanCanvas from './ProfessionalLuopanCanvas';
import { LUOPAN_18_PRESETS } from '../../engine/fengshui/luopan_presets';
import type {
  LiunianShenshaResult,
  BusshaResult,
  LiunianFeixingResult,
  FlyingStarChart,
} from '../../engine/fengshui/types';
import { NINE_STARS } from '../../engine/fengshui/constants';
// G62b 阳宅盘色主题（缺省琥珀；与阴宅同源 LUOPAN_THEMES）
import { LUOPAN_THEME_DEFAULT, type LuopanTheme } from './luopan_canvas_core';

// ===== Props =====

export interface YangMapCenterOverlayProps {
  /** 朝向角度（0-360，0=正北） */
  facingDegree: number;
  /** 坐山名称 */
  sitting: string;
  /** 朝向名称 */
  facing: string;
  /** 流年神煞数据 */
  shensha?: LiunianShenshaResult | null;
  /** 布杀数据 */
  bussha?: BusshaResult | null;
  /** 流年飞星数据 */
  feixing?: LiunianFeixingResult | null;
  /** 玄空飞星盘（宅命盘） */
  flyingStarChart?: FlyingStarChart | null;
  /** 流年年份 */
  year?: number;
  /** 门向角度（如有） */
  doorDegree?: number;
  /** 门向山名（如有） */
  doorMountain?: string;
  /** 罗盘尺寸（默认460） */
  luopanSize?: number;
  /** 吉凶高亮山名（玄空吉凶标注） */
  auspicious?: string[];
  inauspicious?: string[];
  /** 专业盘点击选山回调（sector=山名, deg=坐山角） */
  onSectorClick?: (sector: string, deg: number) => void;
  /** 图层可见性 */
  layers?: Record<string, boolean>;
  /** 板块3-3：地图叠加罗盘手工旋转——拖拽/惯性/磁吸期间回传角度（0=正北，顺时针） */
  onDegreeChange?: (deg: number) => void;
  /** 一次旋转结束回传最终角度（用于坐山联动） */
  onRotateEnd?: (deg: number) => void;
  /** G62b：盘面主题（缺省琥珀；SVG 经典盘与 Canvas 专业盘同源） */
  theme?: LuopanTheme;
}

// ===== 常量 =====

/**
 * R3-1: 统一配色系统——三系分色
 *
 * 凶煞系（暖色阶梯，按严重程度递减）：
 *   太岁=深红 / 岁破=橙红 / 三煞=琥珀 / 五黄=紫(土行传统)
 * 飞星系（冷色系）：吉星=天蓝 / 凶星=靛蓝 / 五黄凶=紫
 * 门向系（金色系，与飞星冷色区分）
 */
const SHA_COLORS = {
  // 凶煞系
  taisui: { fill: 'rgba(220,38,38,0.78)', stroke: '#dc2626', text: '#fca5a5' },      // 深红
  suipo: { fill: 'rgba(234,88,12,0.72)', stroke: '#ea580c', text: '#fdba74' },        // 橙红
  sansha: { fill: 'rgba(217,119,6,0.18)', stroke: 'rgba(217,119,6,0.5)', text: '#fbbf24' }, // 琥珀
  wuhuang: { fill: 'rgba(147,51,234,0.65)', stroke: '#9333ea', text: '#c084fc' },     // 紫(土行)
  // 十二神煞
  ji: { fill: 'rgba(22,163,74,0.32)', stroke: '#16a34a', text: '#4ade80' },           // 翠绿
  xiong: { fill: 'rgba(220,38,38,0.32)', stroke: '#dc2626', text: '#f87171' },         // 深红
} as const;

/** 布杀按 severity 分级配色（收敛红色系） */
function busshaColor(severity: number): { stroke: string; text: string } {
  if (severity >= 70) return { stroke: '#dc2626', text: '#f87171' };  // 高危深红
  if (severity >= 40) return { stroke: '#ea580c', text: '#fb923c' };  // 中危橙红
  return { stroke: '#fca5a5', text: '#fca5a5' };                      // 低危浅红
}

/** 飞星配色：吉星=天蓝 / 凶星=靛蓝 / 五黄凶=紫 */
function feixingColor(star: number, auspicious?: boolean): string {
  if (star === 5) return '#9333ea';          // 五黄大凶=紫
  if (auspicious) return '#0ea5e9';          // 吉星=天蓝
  return '#6366f1';                           // 凶星=靛蓝
}

/** 门向/气口配色：金色系（与飞星冷色区分） */
const DOOR_COLOR = '#eab308';
const DOOR_COLOR_BG = 'rgba(234,179,8,0.25)';

/** 九宫格配色 */
const GRID_COLORS = {
  prosperous: { bg: 'rgba(245,158,11,0.32)', border: '#f59e0b', text: '#fbbf24' },
  bad: { bg: 'rgba(220,38,38,0.25)', border: '#dc2626', text: '#f87171' },
  neutral: { bg: 'rgba(15,23,42,0.55)', border: 'rgba(100,116,139,0.4)', text: '#e2e8f0' },
} as const;

/** 二十四山 → 角度映射 */
const MOUNTAIN_ANGLES: Record<string, number> = {
  '壬': 345, '子': 0, '癸': 15, '丑': 30, '艮': 45, '寅': 60,
  '甲': 75, '卯': 90, '乙': 105, '辰': 120, '巽': 135, '巳': 150,
  '丙': 165, '午': 180, '丁': 195, '未': 210, '坤': 225, '申': 240,
  '庚': 255, '酉': 270, '辛': 285, '戌': 300, '乾': 315, '亥': 330,
};

/** 九宫方位名称（洛书排列：巽离坤/震中兑/艮坎乾） */
const PALACE_NAMES: Record<number, string> = {
  4: '巽', 9: '离', 2: '坤',
  3: '震', 5: '中', 7: '兑',
  8: '艮', 1: '坎', 6: '乾',
};

const PALACE_DIRS: Record<number, string> = {
  4: '东南', 9: '南', 2: '西南',
  3: '东', 5: '中宫', 7: '西',
  8: '东北', 1: '北', 6: '西北',
};

/** 九宫格位置映射 */
const PALACE_POS: Record<number, [number, number]> = {
  4: [0, 0], 9: [1, 0], 2: [2, 0],
  3: [0, 1], 5: [1, 1], 7: [2, 1],
  8: [0, 2], 1: [1, 2], 6: [2, 2],
};

// ===== 几何辅助 =====

function degToRad(deg: number): number {
  return ((deg - 90) * Math.PI) / 180;
}

function polarXY(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = degToRad(deg);
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function mountainToAngle(mountain: string): number {
  return MOUNTAIN_ANGLES[mountain] ?? 0;
}

// ===== 组件 =====

const YangMapCenterOverlay: React.FC<YangMapCenterOverlayProps> = ({
  facingDegree,
  sitting,
  facing,
  shensha,
  bussha,
  feixing,
  flyingStarChart,
  year,
  doorDegree,
  doorMountain,
  luopanSize = 460,
  layers,
  auspicious = [],
  inauspicious = [],
  onDegreeChange,
  onRotateEnd,
  onSectorClick,
  theme,
}) => {
  // 整体画布比罗盘大，留出神煞标注空间
  const canvasSize = luopanSize + 200;
  const cx = canvasSize / 2;
  const cy = canvasSize / 2;
  const luopanR = luopanSize / 2;
  const shenshaR = luopanR + 50; // 神煞标注半径
  const outerLabelR = luopanR + 85; // 外层标注半径

  // 板块3-3：地图叠加罗盘手工旋转（复用统一旋转 hook，与输入面板罗盘同源）
  const rotatable = !!onDegreeChange;
  const rotateRef = useRef<HTMLDivElement>(null);
  const sittingDeg = (facingDegree + 180) % 360;
  const rotation = useLuopanRotation({
    degree: sittingDeg,
    onDegreeChange: (d) => onDegreeChange?.(d),
    onRotateEnd: (d) => onRotateEnd?.(d),
    getCenter: () => {
      const el = rotateRef.current;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    },
    disabled: !rotatable,
  });

  // 经典/专业盘模式：经典=SVG 十层透明盘（老风格）；专业=33层 Canvas 多派别盘（滚轮缩放/盘面切换）
  const [useProLuopan, setUseProLuopan] = useState(false);
  const [luopanPreset, setLuopanPreset] = useState('zonghe_29');
  const [showPresetSelector, setShowPresetSelector] = useState(false);
  const proPresets = LUOPAN_18_PRESETS.filter(p => p.group === 'yang');

  // 罗盘 SVG 字符串（G62b：经典盘盘色跟随主题）
  const luopanSvg = useMemo(
    () => renderLuopanSVG({ facing: facingDegree, layers: 10, size: luopanSize, opacity: 0.85, theme: theme ?? LUOPAN_THEME_DEFAULT }),
    [facingDegree, luopanSize, theme],
  );

  // 图层可见性（默认全部显示）
  const showLuopan = layers?.['罗盘层'] !== false;
  const showShensha = layers?.['流年神煞层'] !== false;
  const showBussha = layers?.['布杀层'] !== false;
  const showFeixing = layers?.['流年飞星层'] !== false;
  const showGrid = layers?.['玄空飞星层'] !== false;
  const showDoor = true;

  // 九宫格尺寸
  const gridCellSize = 48;
  const gridTotal = gridCellSize * 3 + 4;

  return (
    <div
      style={{
        width: canvasSize,
        height: canvasSize,
        position: 'relative',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      {/* === 1. 中心罗盘（经典：SVG 十层透明盘；专业：33层 Canvas 多派别盘，透明化+滚轮缩放+盘面切换） === */}
      {showLuopan && !useProLuopan && (
        <div
          style={{
            position: 'absolute',
            left: cx - luopanR,
            top: cy - luopanR,
            width: luopanSize,
            height: luopanSize,
            zIndex: 10,
            opacity: 0.88,
          }}
          dangerouslySetInnerHTML={{ __html: luopanSvg }}
        />
      )}
      {showLuopan && useProLuopan && (
        <div
          style={{
            position: 'absolute',
            left: cx - luopanR,
            top: cy - luopanR,
            width: luopanSize,
            height: luopanSize,
            zIndex: 10,
            pointerEvents: 'auto',
            clipPath: 'circle(50%)', // 四角穿透不拦截地图点击
          }}
        >
          <ProfessionalLuopanCanvas
            degree={sittingDeg}
            sitting={sitting}
            facing={facing}
            size={luopanSize}
            background="transparent"
            auspicious={auspicious}
            inauspicious={inauspicious}
            preset={luopanPreset}
            onPresetChange={setLuopanPreset}
            onSectorClick={(_layer, sector, deg) => { onSectorClick?.(sector, deg); onDegreeChange?.(deg); }}
            onDegreeChange={(d) => onDegreeChange?.(d)}
            onRotateEnd={(d) => onRotateEnd?.(d)}
            theme={theme ?? LUOPAN_THEME_DEFAULT}
          />
        </div>
      )}

      {/* 板块3-3：罗盘旋转命中区（透明圆盘，pointerEvents 独立开启，可拖拽/惯性/磁吸 24 山；仅经典盘，专业盘用 canvas 自带拖拽旋转） */}
      {showLuopan && rotatable && !useProLuopan && (
        <div
          ref={rotateRef}
          {...rotation.handlers}
          tabIndex={0}
          title="拖拽旋转罗盘定向（Shift 精调）·磁吸 24 山"
          style={{
            position: 'absolute',
            left: cx - luopanR,
            top: cy - luopanR,
            width: luopanSize,
            height: luopanSize,
            zIndex: 12,
            borderRadius: '50%',
            pointerEvents: 'auto',
            cursor: 'grab',
            touchAction: 'none',
            outline: 'none',
          }}
        >
          {/* 罗盘边缘拖拽手柄微标：四个方向小三角指示可拖拽 */}
          <svg
            width={luopanSize}
            height={luopanSize}
            viewBox={`0 0 ${luopanSize} ${luopanSize}`}
            style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }}
          >
            {/* 正上（北）手柄 */}
            <polygon points={`${luopanR},8 ${luopanR - 8},24 ${luopanR + 8},24`}
              fill="rgba(245,158,11,0.55)" stroke="rgba(245,158,11,0.8)" strokeWidth={1} />
            {/* 正下（南）手柄 */}
            <polygon points={`${luopanR},${luopanSize - 8} ${luopanR - 8},${luopanSize - 24} ${luopanR + 8},${luopanSize - 24}`}
              fill="rgba(245,158,11,0.55)" stroke="rgba(245,158,11,0.8)" strokeWidth={1} />
            {/* 正左（西）手柄 */}
            <polygon points={`${8},${luopanR} ${24},${luopanR - 8} ${24},${luopanR + 8}`}
              fill="rgba(245,158,11,0.55)" stroke="rgba(245,158,11,0.8)" strokeWidth={1} />
            {/* 正右（东）手柄 */}
            <polygon points={`${luopanSize - 8},${luopanR} ${luopanSize - 24},${luopanR - 8} ${luopanSize - 24},${luopanR + 8}`}
              fill="rgba(245,158,11,0.55)" stroke="rgba(245,158,11,0.8)" strokeWidth={1} />
          </svg>
        </div>
      )}

      {/* 罗盘模式控制条：经典/专业切换 + 专业盘面选择（阳宅9派） */}
      <div
        style={{
          position: 'absolute',
          bottom: 6,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '3px 8px',
          borderRadius: 10,
          background: 'rgba(10,10,26,0.82)',
          border: '1px solid rgba(42,42,78,0.55)',
          pointerEvents: 'auto',
        }}
      >
        <button
          onClick={() => setUseProLuopan(false)}
          className="text-[11px] px-2 py-0.5 rounded cursor-pointer transition-colors"
          style={!useProLuopan ? { background: 'rgba(245,158,11,0.25)', color: '#fbbf24' } : { color: '#94a3b8', background: 'transparent' }}
        >
          经典盘
        </button>
        <button
          onClick={() => setUseProLuopan(true)}
          className="text-[11px] px-2 py-0.5 rounded cursor-pointer transition-colors"
          style={useProLuopan ? { background: 'rgba(245,158,11,0.25)', color: '#fbbf24' } : { color: '#94a3b8', background: 'transparent' }}
        >
          专业盘
        </button>
        {useProLuopan && (
          <>
            <span className="text-[11px] text-slate-600">|</span>
            <button
              onClick={() => setShowPresetSelector(!showPresetSelector)}
              className="text-[11px] px-2 py-0.5 rounded cursor-pointer transition-colors"
              style={{ color: '#93c5fd', background: showPresetSelector ? 'rgba(96,165,250,0.15)' : 'transparent' }}
            >
              {showPresetSelector ? '关闭' : '盘面'}
            </button>
            <span className="text-[11px] text-amber-400 font-medium">
              {LUOPAN_18_PRESETS.find(p => p.id === luopanPreset)?.name ?? '综合盘'}
            </span>
            {showPresetSelector && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 28,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: 'rgba(10,10,26,0.95)',
                  border: '1px solid rgba(42,42,78,0.6)',
                  borderRadius: 8,
                  width: 200,
                  maxHeight: 280,
                  overflowY: 'auto',
                  zIndex: 35,
                }}
              >
                {proPresets.map(p => (
                  <button
                    key={p.id}
                    onClick={() => { setLuopanPreset(p.id); setShowPresetSelector(false); }}
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      padding: '4px 8px',
                      fontSize: 10,
                      cursor: 'pointer',
                      color: luopanPreset === p.id ? '#fbbf24' : '#cbd5e1',
                      background: luopanPreset === p.id ? 'rgba(245,158,11,0.18)' : 'transparent',
                    }}
                    title={p.description}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* === SVG 叠加层：神煞 + 布杀 + 门向 === */}
      <svg
        width={canvasSize}
        height={canvasSize}
        viewBox={`0 0 ${canvasSize} ${canvasSize}`}
        style={{ position: 'absolute', top: 0, left: 0, zIndex: 20 }}
      >
        {/* === 2. 流年神煞方位标注 === */}
        {showShensha && shensha && (
          <g>
            {/* 太岁 */}
            {shensha.taisui && (() => {
              const angle = mountainToAngle(shensha.taisui.mountain);
              const [x, y] = polarXY(cx, cy, shenshaR, angle);
              const [lx, ly] = polarXY(cx, cy, outerLabelR, angle);
              return (
                <g key="taisui">
                  <polygon
                    points={`${x},${y - 14} ${x + 10},${y + 6} ${x - 10},${y + 6}`}
                    fill={SHA_COLORS.taisui.fill} stroke={SHA_COLORS.taisui.stroke} strokeWidth={1.5}
                  />
                  <text x={lx} y={ly} textAnchor="middle" dominantBaseline="central"
                    fill={SHA_COLORS.taisui.text} fontSize={11} fontWeight="bold"
                    style={{ textShadow: '0 0 4px rgba(0,0,0,0.9)' }}>
                    太岁
                  </text>
                  <line x1={x} y1={y + 6} x2={lx} y2={ly} stroke="rgba(220,38,38,0.3)" strokeWidth={0.8} strokeDasharray="3,2" />
                </g>
              );
            })()}

            {/* 岁破 */}
            {shensha.suipo && (() => {
              const angle = mountainToAngle(shensha.suipo.mountain);
              const [x, y] = polarXY(cx, cy, shenshaR, angle);
              const [lx, ly] = polarXY(cx, cy, outerLabelR, angle);
              return (
                <g key="suipo">
                  <polygon
                    points={`${x},${y - 12} ${x + 9},${y + 5} ${x - 9},${y + 5}`}
                    fill={SHA_COLORS.suipo.fill} stroke={SHA_COLORS.suipo.stroke} strokeWidth={1.2}
                  />
                  <text x={lx} y={ly} textAnchor="middle" dominantBaseline="central"
                    fill={SHA_COLORS.suipo.text} fontSize={10} fontWeight="bold"
                    style={{ textShadow: '0 0 4px rgba(0,0,0,0.9)' }}>
                    岁破
                  </text>
                  <line x1={x} y1={y + 5} x2={lx} y2={ly} stroke="rgba(234,88,12,0.3)" strokeWidth={0.8} strokeDasharray="3,2" />
                </g>
              );
            })()}

            {/* 三煞 — 黄色扇形区域 */}
            {shensha.sansha && shensha.sansha.mountains.length > 0 && (() => {
              const mainAngle = mountainToAngle(shensha.sansha.direction);
              const spread = 22.5; // 三煞跨约3山 ≈ 45°
              const [x1, y1] = polarXY(cx, cy, luopanR + 5, mainAngle - spread);
              const [x2, y2] = polarXY(cx, cy, luopanR + 5, mainAngle + spread);
              const [x3, y3] = polarXY(cx, cy, shenshaR + 10, mainAngle + spread);
              const [x4, y4] = polarXY(cx, cy, shenshaR + 10, mainAngle - spread);
              const [lx, ly] = polarXY(cx, cy, outerLabelR, mainAngle);
              const largeArc = 0;
              return (
                <g key="sansha">
                  <path
                    d={`M${x1} ${y1} A${luopanR + 5} ${luopanR + 5} 0 ${largeArc} 1 ${x2} ${y2}
                        L${x3} ${y3} A${shenshaR + 10} ${shenshaR + 10} 0 ${largeArc} 0 ${x4} ${y4} Z`}
                    fill={SHA_COLORS.sansha.fill} stroke={SHA_COLORS.sansha.stroke} strokeWidth={1}
                  />
                  <text x={lx} y={ly} textAnchor="middle" dominantBaseline="central"
                    fill={SHA_COLORS.sansha.text} fontSize={10} fontWeight="bold"
                    style={{ textShadow: '0 0 4px rgba(0,0,0,0.9)' }}>
                    三煞
                  </text>
                </g>
              );
            })()}

            {/* 五黄 — 紫色标记 */}
            {shensha.wuhuang && (() => {
              const angle = mountainToAngle(shensha.wuhuang.direction);
              const [x, y] = polarXY(cx, cy, shenshaR - 10, angle);
              const [lx, ly] = polarXY(cx, cy, outerLabelR, angle);
              return (
                <g key="wuhuang">
                  <circle cx={x} cy={y} r={11} fill={SHA_COLORS.wuhuang.fill} stroke={SHA_COLORS.wuhuang.stroke} strokeWidth={1.5} />
                  <text x={x} y={y + 4} textAnchor="middle" fill="#fff" fontSize={8} fontWeight="bold">五黄</text>
                  <line x1={x} y1={y + 11} x2={lx} y2={ly} stroke="rgba(147,51,234,0.3)" strokeWidth={0.8} strokeDasharray="3,2" />
                  <text x={lx} y={ly} textAnchor="middle" dominantBaseline="central"
                    fill={SHA_COLORS.wuhuang.text} fontSize={10} fontWeight="bold"
                    style={{ textShadow: '0 0 4px rgba(0,0,0,0.9)' }}>
                    五黄
                  </text>
                </g>
              );
            })()}

            {/* 十二神煞 — 沿罗盘外圈标注 */}
            {shensha.twelveShensha?.map((ss, i) => {
              const angle = mountainToAngle(ss.mountain) || (i * 30);
              const r = shenshaR - 25;
              const [x, y] = polarXY(cx, cy, r, angle);
              // B3900：三态着色 —— `undetermined` 用中性灰（缺数据不产生结论）
              const color =
                ss.type === 'ji' ? SHA_COLORS.ji.stroke : ss.type === 'xiong' ? SHA_COLORS.xiong.stroke : '#94a3b8';
              const bgColor =
                ss.type === 'ji' ? SHA_COLORS.ji.fill : ss.type === 'xiong' ? SHA_COLORS.xiong.fill : 'rgba(148,163,184,0.2)';
              return (
                <g key={`ss12-${i}`}>
                  <circle cx={x} cy={y} r={8} fill={bgColor} stroke={color} strokeWidth={0.8} />
                  <text x={x} y={y + 3} textAnchor="middle" fill={color} fontSize={6} fontWeight="bold">
                    {ss.name.slice(0, 2)}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        {/* === 3. 布杀方位标注（板块3-4：警示红色系 + 字号≥12px + 描边/底色块，保证地图上可读）=== */}
        {showBussha && bussha && bussha.yearSha?.map((ys, i) => {
          const angle = mountainToAngle(ys.mountain) || (i * 30);
          const [x, y] = polarXY(cx, cy, shenshaR + 22, angle);
          const severity = ys.severity;
          // R3-1: 布煞统一警示红色系（收敛配色）
          const bColor = busshaColor(severity);
          const label = ys.name.slice(0, 4);
          const boxW = label.length * 13 + 12;
          return (
            <g key={`bs-${i}`}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke={bColor.stroke} strokeWidth={1} strokeDasharray="5,4" opacity={0.5} />
              <rect x={x - boxW / 2} y={y - 12} width={boxW} height={24} rx={4}
                fill="rgba(28,0,0,0.78)" stroke={bColor.stroke} strokeWidth={1.3} />
              <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central"
                fill={bColor.text} fontSize={13} fontWeight="bold"
                stroke="#000" strokeWidth={0.6} paintOrder="stroke"
                style={{ textShadow: '0 0 4px rgba(0,0,0,0.95)' }}>
                {label}
              </text>
            </g>
          );
        })}

        {/* === 4. 门向/气口标识 === */}
        {showDoor && doorDegree != null && (() => {
          const doorAngle = doorDegree;
          const arrowLen = luopanR + 30;
          const [endX, endY] = polarXY(cx, cy, arrowLen, doorAngle);
          const [midX, midY] = polarXY(cx, cy, arrowLen * 0.6, doorAngle);
          // 箭头三角
          const tipAngle = degToRad(doorAngle);
          const arrowSize = 8;
          const a1x = endX - arrowSize * Math.cos(tipAngle - 0.3);
          const a1y = endY - arrowSize * Math.sin(tipAngle - 0.3);
          const a2x = endX - arrowSize * Math.cos(tipAngle + 0.3);
          const a2y = endY - arrowSize * Math.sin(tipAngle + 0.3);
          const label = doorMountain ? `门向: ${doorAngle.toFixed(0)}° / ${doorMountain}` : `门向: ${doorAngle.toFixed(0)}°`;
          return (
            <g key="door">
              <line x1={cx} y1={cy} x2={endX} y2={endY}
                stroke={DOOR_COLOR} strokeWidth={2.5} strokeLinecap="round" opacity={0.8} />
              <line x1={cx} y1={cy} x2={endX} y2={endY}
                stroke={DOOR_COLOR_BG} strokeWidth={6} strokeLinecap="round" />
              <polygon points={`${endX},${endY} ${a1x},${a1y} ${a2x},${a2y}`}
                fill={DOOR_COLOR} opacity={0.9} />
              {/* 纳气口标签 */}
              <rect x={midX - 30} y={midY - 9} width={60} height={18} rx={4}
                fill="rgba(0,0,0,0.78)" stroke={DOOR_COLOR} strokeWidth={1} />
              <text x={midX} y={midY + 3} textAnchor="middle" fill={DOOR_COLOR} fontSize={8} fontWeight="bold">
                {label}
              </text>
              {/* 纳气口标记 */}
              <circle cx={endX} cy={endY} r={4} fill={DOOR_COLOR} opacity={0.7} />
            </g>
          );
        })()}

        {/* 如果没有专门的门向数据，用朝向画箭头 */}
        {showDoor && doorDegree == null && (() => {
          const doorAngle = (facingDegree + 180) % 360; // 朝向方向
          const arrowLen = luopanR + 25;
          const [endX, endY] = polarXY(cx, cy, arrowLen, doorAngle);
          const tipAngle = degToRad(doorAngle);
          const arrowSize = 7;
          const a1x = endX - arrowSize * Math.cos(tipAngle - 0.3);
          const a1y = endY - arrowSize * Math.sin(tipAngle - 0.3);
          const a2x = endX - arrowSize * Math.cos(tipAngle + 0.3);
          const a2y = endY - arrowSize * Math.sin(tipAngle + 0.3);
          return (
            <g key="door-default">
              <line x1={cx} y1={cy} x2={endX} y2={endY}
                stroke={DOOR_COLOR_BG} strokeWidth={1.5} strokeDasharray="6,4" strokeLinecap="round" />
              <polygon points={`${endX},${endY} ${a1x},${a1y} ${a2x},${a2y}`}
                fill={DOOR_COLOR_BG} />
              <text x={endX} y={endY - 10} textAnchor="middle" fill={DOOR_COLOR} fontSize={7} opacity={0.7}>
                向{facing} {facingDegree.toFixed(0)}°
              </text>
            </g>
          );
        })()}

        {/* === 5. 流年飞星外圈标注 === */}
        {showFeixing && feixing?.yearPalaces?.map((palace) => {
          const dirName = PALACE_DIRS[palace.palace];
          if (!dirName || palace.palace === 5) return null;
          // 找到对应角度
          const angleMap: Record<string, number> = {
            '北': 0, '东北': 45, '东': 90, '东南': 135,
            '南': 180, '西南': 225, '西': 270, '西北': 315,
          };
          const angle = angleMap[dirName] ?? 0;
          const r = shenshaR + 30;
          const [x, y] = polarXY(cx, cy, r, angle);
          const starInfo = NINE_STARS[palace.yearStar];
          // R3-1: 飞星冷色系——吉星天蓝 / 凶星靛蓝 / 五黄凶紫
          const starColor = feixingColor(palace.yearStar, starInfo?.auspicious);
          return (
            <g key={`fx-${palace.palace}`}>
              <rect x={x - 14} y={y - 10} width={28} height={20} rx={4}
                fill="rgba(0,0,0,0.75)" stroke={starColor} strokeWidth={0.8} />
              <text x={x} y={y - 2} textAnchor="middle" fill={starColor} fontSize={9} fontWeight="bold">
                {palace.yearStar}
              </text>
              <text x={x} y={y + 7} textAnchor="middle" fill="rgba(255,255,255,0.5)" fontSize={5}>
                {starInfo?.name?.slice(1, 3) || ''}
              </text>
            </g>
          );
        })}
      </svg>

      {/* === 6. 九宫格叠加（HTML div，居中于罗盘上方）=== */}
      {showGrid && flyingStarChart && (
        <div
          style={{
            position: 'absolute',
            left: cx - gridTotal / 2,
            top: cy - gridTotal / 2,
            width: gridTotal,
            height: gridTotal,
            zIndex: 15,
            opacity: 0.7,
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, width: '100%', height: '100%' }}>
            {[0, 1, 2].map(row =>
              [0, 1, 2].map(col => {
                const pStar = flyingStarChart.periodStars?.[row]?.[col] ?? 0;
                const mStar = flyingStarChart.mountainStars?.[row]?.[col] ?? 0;
                const fStar = flyingStarChart.facingStars?.[row]?.[col] ?? 0;
                const period = flyingStarChart.period || 9;
                const isProsperous = pStar === period;
                const isBad = pStar === 2 || pStar === 5;
                const bgColor = isProsperous
                  ? GRID_COLORS.prosperous.bg
                  : isBad
                    ? GRID_COLORS.bad.bg
                    : GRID_COLORS.neutral.bg;
                const borderColor = isProsperous ? GRID_COLORS.prosperous.border : isBad ? GRID_COLORS.bad.border : GRID_COLORS.neutral.border;
                const nameMap = ['巽', '离', '坤', '震', '中', '兑', '艮', '坎', '乾'];
                const dirMap = ['东南', '南', '西南', '东', '中宫', '西', '东北', '北', '西北'];
                const idx = row * 3 + col;

                // 流年飞星叠加
                const yearPalace = feixing?.yearPalaces?.find(p => p.palace === (idx === 4 ? 5 : [4, 9, 2, 3, 5, 7, 8, 1, 6][idx]));
                const yearStar = yearPalace?.yearStar;

                return (
                  <div
                    key={`${row}-${col}`}
                    style={{
                      background: bgColor,
                      border: `1px solid ${borderColor}`,
                      borderRadius: 3,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 1,
                      backdropFilter: 'blur(4px)',
                    }}
                  >
                    <span style={{ fontSize: 7, color: 'rgba(255,255,255,0.5)', lineHeight: 1 }}>
                      {dirMap[idx]}
                    </span>
                    <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                      <span style={{
                        fontSize: 11, fontWeight: 'bold',
                        color: isProsperous ? GRID_COLORS.prosperous.text : isBad ? GRID_COLORS.bad.text : GRID_COLORS.neutral.text,
                      }}>
                        {pStar}
                      </span>
                      <span style={{ fontSize: 7, color: '#86efac' }}>{mStar}</span>
                      <span style={{ fontSize: 7, color: '#93c5fd' }}>{fStar}</span>
                    </div>
                    {yearStar != null && showFeixing && (
                      <span style={{ fontSize: 6, color: '#c084fc', lineHeight: 1 }}>
                        年{yearStar}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* === 布杀风险等级（右下角） === */}
      {showBussha && bussha?.riskLevel && (
        <div
          style={{
            position: 'absolute',
            right: 10,
            bottom: 10,
            zIndex: 25,
            background: bussha.riskLevel === 'critical' ? 'rgba(220,38,38,0.85)' :
              bussha.riskLevel === 'high' ? 'rgba(234,88,12,0.8)' :
                bussha.riskLevel === 'medium' ? 'rgba(202,138,4,0.7)' : 'rgba(34,197,94,0.5)',
            borderRadius: 6,
            padding: '4px 10px',
            fontSize: 12,
            color: '#fff',
            fontWeight: 'bold',
            backdropFilter: 'blur(4px)',
          }}
        >
          布杀风险: {bussha.totalRiskScore.toFixed(0)}
        </div>
      )}

      {/* === 流年年份标题 === */}
      {year && (
        <div
          style={{
            position: 'absolute',
            top: 4,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 25,
            background: 'rgba(0,0,0,0.8)',
            borderRadius: 4,
            padding: '2px 10px',
            fontSize: 10,
            color: '#f59e0b',
            fontWeight: 'bold',
            border: '1px solid rgba(245,158,11,0.4)',
          }}
        >
          {year}年流年神煞
        </div>
      )}
    </div>
  );
};

export default YangMapCenterOverlay;
