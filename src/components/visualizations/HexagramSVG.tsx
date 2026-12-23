/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 卦象 SVG 可视化（神数可视化：邵子先天/后天命卦、皇极值年卦、铁板本命卦、大定四宫卦）
 *
 * - 六爻卦：下卦（内卦）在下三爻，上卦（外卦）在上三爻；阳爻实线、阴爻断线
 * - 三爻卦：大定数「数转卦」四宫卦（元/会/运/世）
 * - dongYao 高亮动爻（1-6 自下而上）
 * - name 支持解析 64 卦名（如「乾为天」「火地晋」），也可直接传 upper/lower 八单卦名
 */

import React from 'react';
import { HEXAGRAM_MAP } from '../../engine/huangji/huangji_hexagrams.ts';

/** 八单卦三爻线型（自下而上，1=阳 0=阴） */
export const TRIGRAM_LINES: Record<string, [number, number, number]> = {
  乾: [1, 1, 1],
  兑: [1, 1, 0],
  离: [1, 0, 1],
  震: [1, 0, 0],
  巽: [0, 1, 1],
  坎: [0, 1, 0],
  艮: [0, 0, 1],
  坤: [0, 0, 0],
};

/** 64 卦名中的自然意象别名 → 八单卦 */
const TRIGRAM_ALIAS: Record<string, string> = {
  天: '乾', 泽: '兑', 火: '离', 雷: '震', 风: '巽', 水: '坎', 山: '艮', 地: '坤',
};

export function canonicalTrigram(name?: string): string | undefined {
  if (!name) return undefined;
  return TRIGRAM_ALIAS[name] ?? name;
}

/**
 * 解析 64 卦名 → 上下卦。优先级：
 * 1. 完整 64 卦名（无妄/同人/夬/姤/鼎/革…，含纯卦名 乾/坤…）经引擎 HEXAGRAM_MAP 精确映射；
 * 2. 「X为X」纯卦名（如 乾为天）→ 上下同卦；
 * 3. 自然意象全名（水雷屯/天泽履/火地晋…）→ 扫描取前两个自然意象字为上/下卦；
 * 4. 均未命中 → upper/lower 为 undefined，由渲染层显式降级（禁止静默回退全阴坤象）。
 */
export function parseHexagramName(name?: string): { upper?: string; lower?: string; name: string } {
  const s = (name ?? '').trim();
  if (!s) return { name: '' };
  // 1. 精确 64 卦名映射（引擎表，覆盖铁板/皇极输出单双字卦名）
  const exact = HEXAGRAM_MAP[s];
  if (exact) return { upper: exact.upperTrigram, lower: exact.lowerTrigram, name: s };
  // 2. 纯卦「X为X」
  if (s.includes('为')) {
    const a = canonicalTrigram(s.split('为')[0]);
    return { upper: a, lower: a, name: s };
  }
  // 3. 自然意象全名（标准 64 卦全名前两字即上下卦意象：水雷屯→坎/震、天泽履→乾/兑…）
  const nature: string[] = [];
  for (const ch of s) {
    const t = TRIGRAM_ALIAS[ch];
    if (t) nature.push(t);
    if (nature.length >= 2) break;
  }
  if (nature.length === 2) return { upper: nature[0], lower: nature[1], name: s };
  // 4. 未知卦名：显式降级（不渲染爻线，渲染层画占位）
  return { name: s };
}

interface HexagramSVGProps {
  /** 上卦（八单卦名，如 乾/兑/离…） */
  upper?: string;
  /** 下卦（八单卦名） */
  lower?: string;
  /** 64 卦名（如「乾为天」「火地晋」）；提供时优先解析 */
  name?: string;
  /** 动爻（1-6 自下而上），高亮金环 */
  dongYao?: number;
  /** 三爻卦模式（大定四宫卦：单卦） */
  trigram?: boolean;
  /** 尺寸 px（宽），高度 = 尺寸 × 0.72 */
  size?: number;
  /** 主色 */
  accent?: string;
  /** 卦名文字色 */
  labelColor?: string;
}

/** 单爻绘制：阳=实线，阴=两段断线；动爻加金环 */
function YaoLine({ yang, yao, active, color, stroke }: {
  yang: boolean;
  yao: number;
  active: boolean;
  color: string;
  stroke: number;
}) {
  const gap = stroke * 2.2;
  const half = (100 - gap) / 2;
  return (
    <g transform={`translate(0 ${(5 - yao) * 20})`}>
      {active && (
        <rect x={0} y={-2.5} width={100} height={15} rx={3} fill="none" stroke="#fbbf24" strokeWidth={2} opacity={0.9} />
      )}
      {yang ? (
        <rect x={6} y={0} width={88} height={stroke} rx={stroke / 2} fill={color} />
      ) : (
        <>
          <rect x={6} y={0} width={half} height={stroke} rx={stroke / 2} fill={color} />
          <rect x={6 + half + gap} y={0} width={half} height={stroke} rx={stroke / 2} fill={color} />
        </>
      )}
    </g>
  );
}

export default function HexagramSVG({
  upper, lower, name, dongYao, trigram = false, size = 64,
  accent = '#fbbf24', labelColor = '#94a3b8',
}: HexagramSVGProps) {
  const parsed = parseHexagramName(name);
  const up = canonicalTrigram(upper ?? parsed.upper);
  const lo = canonicalTrigram(lower ?? parsed.lower);
  // 未知卦显式降级：任一卦名无法映射到八单卦线型（含三爻模式坏卦名）→ 画占位，禁止静默回退全阴坤象
  const upValid = !!up && !!TRIGRAM_LINES[up];
  const loValid = !!lo && !!TRIGRAM_LINES[lo];
  // 六爻模式任一侧非法即占位（单侧非法静默渲染全阴坤象会误导观者）；
  // 三爻模式可合法缺省下卦，仅上卦非法时占位。
  const unknown = trigram ? !upValid : (!upValid || !loValid);
  const upLines = upValid ? TRIGRAM_LINES[up as string] : [0, 0, 0];
  const loLines = loValid ? TRIGRAM_LINES[lo as string] : [0, 0, 0];
  // 爻线自下而上：下卦 1-3 爻，上卦 4-6 爻（三爻卦只用下卦位置 1-3）
  const lines: { yang: boolean; yao: number }[] = trigram
    ? upLines.map((yang, i) => ({ yang: yang === 1, yao: i + 1 }))
    : [
        ...loLines.map((yang, i) => ({ yang: yang === 1, yao: i + 1 })),
        ...upLines.map((yang, i) => ({ yang: yang === 1, yao: i + 4 })),
      ];
  const stroke = Math.max(5, size / 9);
  const height = size * 0.72;
  const label = trigram ? (up ?? '') : parsed.name;
  return (
    <svg
      width={size}
      height={height + (label ? 14 : 0)}
      viewBox={`0 0 ${size} ${height + (label ? 14 : 0)}`}
      className="inline-block align-middle select-none"
    >
      {unknown ? (
        <g>
          <rect x="8" y="4" width={size - 16} height={height - 8} rx="4" fill="none" stroke={labelColor} strokeWidth="1" strokeDasharray="4 3" opacity="0.5" />
          <text x={size / 2} y={height / 2 + 3} textAnchor="middle" fontSize={Math.max(8, size / 8)} fill={labelColor} opacity="0.7" fontWeight={600}>
            未知卦
          </text>
        </g>
      ) : (
        <g transform={`scale(${size / 100})`}>
          {lines.map((l, i) => (
            <YaoLine
              key={i}
              yang={l.yang}
              yao={l.yao}
              active={dongYao != null && dongYao === l.yao}
              color={accent}
              stroke={stroke * 100 / size}
            />
          ))}
        </g>
      )}
      {label && (
        <text
          x={size / 2}
          y={height + 11}
          textAnchor="middle"
          fontSize={size / 7}
          fill={labelColor}
          fontWeight={600}
        >
          {label}
        </text>
      )}
    </svg>
  );
}
