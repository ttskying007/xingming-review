/**
 * 流年神煞方位可视化叠加层
 *
 * 功能：
 * 1. 罗盘神煞标识：太岁/岁破/三煞/五黄/十二神煞方位
 * 2. 飞星九宫格：流年飞星与宅命盘叠加（运星/山星/向星/年星四层）
 * 3. 布杀方位标识：十二都天杀/方杀/迭杀
 * 4. 吉凶颜色编码：吉方绿色/凶方红色/中性黄色
 * 5. 同宫杀高亮：二五交加/穿心/斗牛等闪烁高亮
 *
 * 依赖：LiunianShenshaResult, BusshaResult, LiunianFeixingResult 类型
 * 当引擎尚未实现时，组件渲染为空占位。
 */

import React from 'react';
import type { LiunianShenshaResult, BusshaResult, LiunianFeixingResult } from '../../engine/fengshui/types';

interface FengshuiLiunianOverlayProps {
  /** 流年神煞数据 */
  shensha?: LiunianShenshaResult | null;
  /** 布杀数据 */
  bussha?: BusshaResult | null;
  /** 流年飞星叠加数据 */
  feixing?: LiunianFeixingResult | null;
  /** 流年年份 */
  year?: number;
  /** 显示尺寸 */
  size?: number;
  /** 坐山度数 */
  sittingDegree?: number;
}

/** 二十四山 → 角度映射 */
const MOUNTAIN_ANGLES: Record<string, number> = {
  '壬': 345, '子': 0, '癸': 15, '丑': 30, '艮': 45, '寅': 60,
  '甲': 75, '卯': 90, '乙': 105, '辰': 120, '巽': 135, '巳': 150,
  '丙': 165, '午': 180, '丁': 195, '未': 210, '坤': 225, '申': 240,
  '庚': 255, '酉': 270, '辛': 285, '戌': 300, '乾': 315, '亥': 330,
};

/** 方位角度转SVG坐标 */
function angleToXY(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const rad = (angleDeg - 90) * Math.PI / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

/** 九宫格位置映射（洛书九宫） */
const PALACE_POSITIONS: Record<number, [number, number]> = {
  4: [0, 0], 9: [1, 0], 2: [2, 0],
  3: [0, 1], 5: [1, 1], 7: [2, 1],
  8: [0, 2], 1: [1, 2], 6: [2, 2],
};

const PALACE_NAMES: Record<number, string> = {
  4: '巽', 9: '离', 2: '坤',
  3: '震', 5: '中', 7: '兑',
  8: '艮', 1: '坎', 6: '乾',
};

const FengshuiLiunianOverlay: React.FC<FengshuiLiunianOverlayProps> = ({
  shensha,
  bussha,
  feixing,
  year,
  size = 360,
  sittingDegree = 0,
}) => {
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - 20;
  const innerR = outerR * 0.65;
  const nineR = outerR * 0.35;

  // 无任何数据时显示占位
  if (!shensha && !bussha && !feixing) {
    return (
      <div
        style={{ width: '100%', maxWidth: size, aspectRatio: '1 / 1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        className="text-slate-500 text-xs"
      >
        <div className="text-center">
          <div className="text-[10px] opacity-60">流年神煞叠加层</div>
          <div className="text-[11px] opacity-40 mt-1">流年引擎数据暂未就绪</div>
        </div>
      </div>
    );
  }

  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${size} ${size}`} style={{ opacity: 0.85 }}>
      {/* 底圆 */}
      <circle cx={cx} cy={cy} r={outerR} fill="none" stroke="rgba(100,100,150,0.3)" strokeWidth={1} />
      <circle cx={cx} cy={cy} r={innerR} fill="none" stroke="rgba(100,100,150,0.2)" strokeWidth={0.5} strokeDasharray="3,3" />

      {/* 年份标题 */}
      {year && (
        <text x={cx} y={16} textAnchor="middle" fill="#f59e0b" fontSize={11} fontWeight="bold">
          {year}年流年
        </text>
      )}

      {/* ===== 流年神煞标识 ===== */}
      {shensha && (
        <g>
          {/* 太岁 */}
          {shensha.taisui && (() => {
            const angle = MOUNTAIN_ANGLES[shensha.taisui.mountain] ?? 0;
            const [x, y] = angleToXY(cx, cy, outerR - 8, angle);
            return (
              <g key="taisui">
                <circle cx={x} cy={y} r={10} fill="rgba(220,38,38,0.7)" stroke="#dc2626" strokeWidth={1.5} />
                <text x={x} y={y + 4} textAnchor="middle" fill="#fff" fontSize={8} fontWeight="bold">太岁</text>
              </g>
            );
          })()}

          {/* 岁破 */}
          {shensha.suipo && (() => {
            const angle = MOUNTAIN_ANGLES[shensha.suipo.mountain] ?? 0;
            const [x, y] = angleToXY(cx, cy, outerR - 8, angle);
            return (
              <g key="suipo">
                <circle cx={x} cy={y} r={9} fill="rgba(234,88,12,0.6)" stroke="#ea580c" strokeWidth={1} />
                <text x={x} y={y + 3} textAnchor="middle" fill="#fff" fontSize={7}>岁破</text>
              </g>
            );
          })()}

          {/* 三煞 */}
          {shensha.sansha && shensha.sansha.mountains.length > 0 && (() => {
            const angle = MOUNTAIN_ANGLES[shensha.sansha.direction] ?? 0;
            const [x, y] = angleToXY(cx, cy, outerR - 25, angle);
            return (
              <g key="sansha">
                <rect x={x - 16} y={y - 8} width={32} height={16} rx={3} fill="rgba(185,28,28,0.5)" stroke="#b91c1c" strokeWidth={1} />
                <text x={x} y={y + 4} textAnchor="middle" fill="#fecaca" fontSize={7}>三煞</text>
              </g>
            );
          })()}

          {/* 五黄 */}
          {shensha.wuhuang && (() => {
            const angle = MOUNTAIN_ANGLES[shensha.wuhuang.direction] ?? 0;
            const [x, y] = angleToXY(cx, cy, innerR + 10, angle);
            return (
              <g key="wuhuang">
                <polygon points={`${x},${y - 12} ${x + 10},${y + 6} ${x - 10},${y + 6}`} fill="rgba(202,138,4,0.7)" stroke="#ca8a04" strokeWidth={1} />
                <text x={x} y={y + 3} textAnchor="middle" fill="#fff" fontSize={7} fontWeight="bold">五黄</text>
              </g>
            );
          })()}

          {/* 十二神煞 */}
          {shensha.twelveShensha?.map((ss, i) => {
            const angle = MOUNTAIN_ANGLES[ss.mountain] ?? (i * 30);
            const r = innerR - 5;
            const [x, y] = angleToXY(cx, cy, r, angle);
            // B3900：三态着色 —— `undetermined` 用中性灰，不套凶色（缺数据不产生结论）
            const color = ss.type === 'ji' ? '#22c55e' : ss.type === 'xiong' ? '#ef4444' : '#94a3b8';
            return (
              <g key={`ss-${i}`}>
                <circle
                  cx={x}
                  cy={y}
                  r={6}
                  fill={
                    ss.type === 'ji'
                      ? 'rgba(34,197,94,0.3)'
                      : ss.type === 'xiong'
                        ? 'rgba(239,68,68,0.3)'
                        : 'rgba(148,163,184,0.25)'
                  }
                  stroke={color}
                  strokeWidth={0.8}
                />
                <text x={x} y={y + 3} textAnchor="middle" fill={color} fontSize={5}>{ss.name.slice(0, 2)}</text>
              </g>
            );
          })}
        </g>
      )}

      {/* ===== 布杀方位标识 ===== */}
      {bussha && (
        <g>
          {bussha.yearSha?.map((ys, i) => {
            const angle = MOUNTAIN_ANGLES[ys.mountain] ?? (i * 30);
            const [x, y] = angleToXY(cx, cy, outerR - 40, angle);
            const severity = ys.severity;
            const color = severity >= 70 ? '#dc2626' : severity >= 40 ? '#ca8a04' : '#888';
            return (
              <g key={`ys-${i}`}>
                <line x1={cx} y1={cy} x2={x} y2={y} stroke={color} strokeWidth={1} strokeDasharray="4,4" opacity={0.5} />
                <rect x={x - 14} y={y - 6} width={28} height={12} rx={2} fill="rgba(0,0,0,0.6)" stroke={color} strokeWidth={0.8} />
                <text x={x} y={y + 3} textAnchor="middle" fill={color} fontSize={6}>{ys.name.slice(0, 4)}</text>
              </g>
            );
          })}

          {/* 风险等级 */}
          {bussha.riskLevel && (
            <g>
              <rect x={cx - 25} y={size - 28} width={50} height={16} rx={4}
                fill={bussha.riskLevel === 'critical' ? 'rgba(220,38,38,0.8)' :
                  bussha.riskLevel === 'high' ? 'rgba(234,88,12,0.7)' :
                    bussha.riskLevel === 'medium' ? 'rgba(202,138,4,0.6)' : 'rgba(34,197,94,0.4)'}
              />
              <text x={cx} y={size - 17} textAnchor="middle" fill="#fff" fontSize={8}>
                风险:{bussha.totalRiskScore.toFixed(0)}
              </text>
            </g>
          )}
        </g>
      )}

      {/* ===== 流年飞星九宫格 ===== */}
      {feixing && feixing.yearPalaces && feixing.yearPalaces.length > 0 && (
        <g>
          {/* 九宫格背景 */}
          {feixing.yearPalaces.map((palace) => {
            const pos = PALACE_POSITIONS[palace.palace];
            if (!pos) return null;
            const gx = cx - nineR + pos[0] * (nineR * 2 / 3) + 2;
            const gy = cy - nineR + pos[1] * (nineR * 2 / 3) + 2;
            const cellSize = nineR * 2 / 3 - 4;

            // 同宫杀检测
            const tongSha = feixing.tongGongSha?.find(t => t.palace === palace.palace);
            const bgColor = tongSha
              ? 'rgba(220,38,38,0.25)'
              : palace.ji_xiong?.includes('吉') ? 'rgba(34,197,94,0.1)' :
                palace.ji_xiong?.includes('凶') ? 'rgba(239,68,68,0.1)' : 'rgba(100,100,150,0.05)';

            return (
              <g key={`palace-${palace.palace}`}>
                <rect x={gx} y={gy} width={cellSize} height={cellSize} fill={bgColor}
                  stroke="rgba(100,100,150,0.3)" strokeWidth={0.5} rx={2} />
                {/* 宫名 */}
                <text x={gx + cellSize / 2} y={gy + 9} textAnchor="middle" fill="#94a3b8" fontSize={6}>
                  {PALACE_NAMES[palace.palace]}
                </text>
                {/* 四层飞星 */}
                <text x={gx + 5} y={gy + 20} fill="#a78bfa" fontSize={7} fontWeight="bold">{palace.mountainStar}</text>
                <text x={gx + cellSize / 2} y={gy + 20} textAnchor="middle" fill="#f59e0b" fontSize={9} fontWeight="bold">{palace.yearStar}</text>
                <text x={gx + cellSize - 5} y={gy + 20} textAnchor="end" fill="#22d3ee" fontSize={7} fontWeight="bold">{palace.facingStar}</text>
                {/* 组合描述 */}
                {palace.combo && (
                  <text x={gx + cellSize / 2} y={gy + cellSize - 3} textAnchor="middle" fill="#64748b" fontSize={5}>
                    {/* trunc-ok: SVG 内组合标注取前 6 个（图表布局配额） */}
                    {palace.combo.slice(0, 6)}
                  </text>
                )}
              </g>
            );
          })}

          {/* 同宫杀闪烁高亮 */}
          {feixing.tongGongSha?.map((sha, i) => {
            const pos = PALACE_POSITIONS[sha.palace];
            if (!pos) return null;
            const gx = cx - nineR + pos[0] * (nineR * 2 / 3) + 2;
            const gy = cy - nineR + pos[1] * (nineR * 2 / 3) + 2;
            const cellSize = nineR * 2 / 3 - 4;
            return (
              <g key={`tongsha-${i}`}>
                <rect x={gx} y={gy} width={cellSize} height={cellSize} fill="none"
                  stroke="#dc2626" strokeWidth={2} rx={2} opacity={0.8}>
                  <animate attributeName="opacity" values="0.3;0.9;0.3" dur="1.5s" repeatCount="indefinite" />
                </rect>
                <text x={gx + cellSize / 2} y={gy + cellSize / 2 + 3} textAnchor="middle" fill="#fca5a5" fontSize={6} fontWeight="bold">
                  {sha.name.slice(0, 4)}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {/* 坐向指示线 */}
      <line
        x1={cx} y1={cy}
        x2={cx + (outerR - 5) * Math.cos((sittingDegree - 90) * Math.PI / 180)}
        y2={cy + (outerR - 5) * Math.sin((sittingDegree - 90) * Math.PI / 180)}
        stroke="rgba(245,158,11,0.5)" strokeWidth={1} strokeDasharray="6,3"
      />
    </svg>
  );
};

export default FengshuiLiunianOverlay;
