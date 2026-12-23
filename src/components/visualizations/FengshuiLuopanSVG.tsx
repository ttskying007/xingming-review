/**
 * 风水罗盘 SVG 可视化组件
 *
 * 五层罗盘：
 *   外圈：天盘缝针（+7.5°偏移）
 *   第四圈：人盘中针（-7.5°偏移）
 *   第三圈：地盘正针（二十四山）
 *   第二圈：八卦
 *   内圈：核心
 * 指针显示当前朝向角度，按五行属性着色
 */

import React, { useMemo } from 'react';
import {
  TWENTY_FOUR_MOUNTAINS,
  MOUNTAIN_DEGREES,
  MOUNTAIN_WUXING,
} from '../../engine/fengshui/constants';
import { WUXING_COLORS } from '../../constants/colors.ts';

interface LuopanSVGProps {
  /** 当前朝向角度（0-360，0=正北） */
  degree?: number;
  /** 坐山名称 */
  sitting?: string;
  /** 朝向名称 */
  facing?: string;
  /** SVG 尺寸 */
  size?: number;
  /** 点击山的回调 */
  onMountainClick?: (mountain: string, degree: number) => void;
  /** 吉位方位/山名列表 */
  auspicious?: string[];
  /** 凶位方位/山名列表 */
  inauspicious?: string[];
}

/** 八卦名称（内圈） */
const BAGUA_INNER = ['坎', '艮', '震', '巽', '离', '坤', '兑', '乾'];
const BAGUA_DEGREES = [0, 45, 90, 135, 180, 225, 270, 315];

/** 八卦 → 对应二十四山 */
const BAGUA_MOUNTAINS: Record<string, string[]> = {
  坎: ['壬', '子', '癸'],
  艮: ['丑', '艮', '寅'],
  震: ['甲', '卯', '乙'],
  巽: ['辰', '巽', '巳'],
  离: ['丙', '午', '丁'],
  坤: ['未', '坤', '申'],
  兑: ['庚', '酉', '辛'],
  乾: ['戌', '乾', '亥'],
};

/** 方位词 → 卦名 */
const DIRECTION_TO_BAGUA: Record<string, string> = {
  北: '坎', 东北: '艮', 东: '震', 东南: '巽',
  南: '离', 西南: '坤', 西: '兑', 西北: '乾',
};

/** 方位词按长度降序排列，避免"北"误匹配"西北"等双字方位 */
const SORTED_DIRECTIONS = Object.keys(DIRECTION_TO_BAGUA).sort((a, b) => b.length - a.length);

/** 三盘颜色 */
const PLATE_COLORS = {
  heaven: '#E57373',  // 天盘缝针 — 红色系
  human: '#81C784',   // 人盘中针 — 绿色系
  earth: '#90CAF9',   // 地盘正针 — 蓝色系
};

export default function FengshuiLuopanSVG({
  degree = 0,
  sitting,
  facing,
  size = 480,
  onMountainClick,
  auspicious = [],
  inauspicious = [],
}: LuopanSVGProps) {
  const cx = size / 2;
  const cy = size / 2;
  const heavenR = size * 0.46;  // 天盘缝针外圈
  const humanR = size * 0.38;   // 人盘中针
  const earthR = size * 0.30;   // 地盘正针
  const baguaR = size * 0.22;   // 八卦圈
  const coreR = size * 0.13;    // 核心圈

  /** 角度转 SVG 坐标（0°=上/北，顺时针） */
  const polarToXY = (r: number, deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  /** 绘制弧形路径 */
  const arcPath = (r: number, startDeg: number, endDeg: number) => {
    const start = polarToXY(r, startDeg);
    const end = polarToXY(r, endDeg);
    const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
  };

  /** 绘制扇区 */
  const sectorPath = (outerRadius: number, innerRadius: number, startDeg: number, endDeg: number) => {
    const outerStart = polarToXY(outerRadius, startDeg);
    const outerEnd = polarToXY(outerRadius, endDeg);
    const innerStart = polarToXY(innerRadius, startDeg);
    const innerEnd = polarToXY(innerRadius, endDeg);
    const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
    return [
      `M ${outerStart.x} ${outerStart.y}`,
      `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
      `L ${innerEnd.x} ${innerEnd.y}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
      'Z',
    ].join(' ');
  };

  const mountains = useMemo(() => {
    // 解析吉凶方位（支持二十四山名、八卦名、方位词）
    const jiMountains = new Set<string>();
    const xiongMountains = new Set<string>();

    const addFromList = (list: string[], target: Set<string>) => {
      for (const item of list) {
        const clean = item.trim();
        if (TWENTY_FOUR_MOUNTAINS.includes(clean as any)) {
          target.add(clean);
          continue;
        }
        // 八卦匹配
        const baguaMatch = Object.keys(BAGUA_MOUNTAINS).find(b => clean.includes(b));
        if (baguaMatch) {
          BAGUA_MOUNTAINS[baguaMatch].forEach(m => target.add(m));
          continue;
        }
        // 方位词匹配（长词优先，避免"北"误匹配"西北"等）
        const dirMatch = SORTED_DIRECTIONS.find(d => clean.includes(d));
        if (dirMatch) {
          BAGUA_MOUNTAINS[DIRECTION_TO_BAGUA[dirMatch]].forEach(m => target.add(m));
        }
      }
    };

    addFromList(auspicious, jiMountains);
    addFromList(inauspicious, xiongMountains);

    return TWENTY_FOUR_MOUNTAINS.map((name, i) => {
      const centerDeg = MOUNTAIN_DEGREES[name] ?? (i * 15 + 345) % 360;
      const startDeg = centerDeg - 7.5;
      const endDeg = centerDeg + 7.5;
      const wuxing = MOUNTAIN_WUXING[name] || '土';
      const color = WUXING_COLORS[wuxing] || '#888';
      const isActive = name === sitting || name === facing;
      const luck = jiMountains.has(name) ? '吉' : xiongMountains.has(name) ? '凶' : '平';
      return { name, centerDeg, startDeg, endDeg, wuxing, color, isActive, luck };
    });
  }, [sitting, facing, auspicious, inauspicious]);

  /** 渲染三盘中的某一圈（偏移后的24山） */
  const renderPlate = (
    outerRadius: number,
    innerRadius: number,
    offsetDeg: number,
    plateColor: string,
    label: string,
    fontSize: number,
  ) => (
    <g>
      {mountains.map((m) => {
        const cDeg = m.centerDeg + offsetDeg;
        const sDeg = m.startDeg + offsetDeg;
        const eDeg = m.endDeg + offsetDeg;
        const textPos = polarToXY((outerRadius + innerRadius) / 2, cDeg);
        return (
          <g key={`${label}-${m.name}`}>
            <path
              d={sectorPath(outerRadius, innerRadius, sDeg, eDeg)}
              fill={m.isActive ? m.color + '30' : m.luck === '吉' ? '#22c55e' : m.luck === '凶' ? '#ef4444' : '#0e0e22'}
              fillOpacity={m.isActive ? 0.18 : m.luck !== '平' ? 0.35 : 1}
              stroke={m.luck === '吉' ? 'rgba(34,197,94,0.7)' : m.luck === '凶' ? 'rgba(239,68,68,0.7)' : plateColor + '40'}
              strokeWidth={m.luck !== '平' ? 0.9 : 0.3}
            />
            <text
              x={textPos.x}
              y={textPos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill={m.isActive ? m.color : plateColor}
              fontSize={14}
              fontWeight={m.isActive ? 'bold' : 'normal'}
              transform={`rotate(${cDeg}, ${textPos.x}, ${textPos.y})`}
              opacity={1}
              pointerEvents="none"
            >
              {m.name}
            </text>
          </g>
        );
      })}
    </g>
  );

  /** 将角度格式化为可读方位描述 */
  const formatDirection = (deg: number) => {
    const d = ((deg % 360) + 360) % 360;
    if (d === 0) return '正北';
    if (d < 90) return `北偏东${d.toFixed(0)}°`;
    if (d === 90) return '正东';
    if (d < 180) return `东偏南${(d - 90).toFixed(0)}°`;
    if (d === 180) return '正南';
    if (d < 270) return `南偏西${(d - 180).toFixed(0)}°`;
    if (d === 270) return '正西';
    return `西偏北${(d - 270).toFixed(0)}°`;
  };

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      className="select-none"
      style={{ userSelect: 'none', touchAction: 'none' }}
    >
      {/* 盘面旋转组（盘转针不转）：三盘/八卦/分隔线/背景随朝向 -degree 旋转，
          使当前朝向的山转至正北（表盘模式）；指针/北标记/度数文字保持在组外绝对朝向 */}
      <g transform={`rotate(${-degree} ${cx} ${cy})`}>
      {/* 背景 */}
      <circle cx={cx} cy={cy} r={heavenR + 8} fill="#1e293b" stroke="#2a2a4e" strokeWidth={1} opacity={1} />

      {/* 外圈：天盘缝针（+7.5°偏移） */}
      {renderPlate(heavenR, humanR, 7.5, PLATE_COLORS.heaven, 'heaven', size * 0.024)}

      {/* 天盘标签 */}
      <text x={cx + heavenR - 6} y={cy - 3} textAnchor="end" fill={PLATE_COLORS.heaven} fontSize={12} opacity={1} pointerEvents="none">
        天盘
      </text>

      {/* 第四圈：人盘中针（-7.5°偏移） */}
      {renderPlate(humanR, earthR, -7.5, PLATE_COLORS.human, 'human', size * 0.024)}

      {/* 人盘标签 */}
      <text x={cx + humanR - 6} y={cy - 3} textAnchor="end" fill={PLATE_COLORS.human} fontSize={12} opacity={1} pointerEvents="none">
        人盘
      </text>

      {/* 第三圈：地盘正针（当前24山，无偏移） */}
      {mountains.map((m) => {
        const textPos = polarToXY((earthR + baguaR) / 2, m.centerDeg);
        const rotation = m.centerDeg;
        return (
          <g key={`earth-${m.name}`} onClick={() => onMountainClick?.(m.name, m.centerDeg)} className="cursor-pointer">
            {/* 扇区背景 */}
            <path
              d={sectorPath(earthR, baguaR, m.startDeg, m.endDeg)}
              fill={m.isActive ? m.color + '40' : m.luck === '吉' ? '#22c55e' : m.luck === '凶' ? '#ef4444' : '#12122a'}
              fillOpacity={m.isActive ? 0.25 : m.luck !== '平' ? 0.35 : 1}
              stroke={m.isActive ? '#FFD700' : PLATE_COLORS.earth + '40'}
              strokeWidth={m.isActive ? 2 : 0.5}
              opacity={m.isActive ? 1 : 1}
            />
            {/* 吉凶色块标识（外圈小点） */}
            {m.luck !== '平' && (() => {
              const markerPos = polarToXY((earthR + heavenR) / 2, m.centerDeg);
              return (
                <circle
                  cx={markerPos.x}
                  cy={markerPos.y}
                  r={size * 0.01}
                  fill={m.luck === '吉' ? '#22c55e' : '#ef4444'}
                  opacity={0.9}
                />
              );
            })()}
            {/* 山名 */}
            <text
              x={textPos.x}
              y={textPos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill={m.isActive ? m.color : PLATE_COLORS.earth}
              fontSize={14}
              fontWeight={m.isActive ? 'bold' : 'normal'}
              transform={`rotate(${rotation}, ${textPos.x}, ${textPos.y})`}
              pointerEvents="none"
            >
              {m.name}
            </text>
          </g>
        );
      })}

      {/* 地盘标签 */}
      <text x={cx + earthR - 4} y={cy + 10} textAnchor="end" fill={PLATE_COLORS.earth} fontSize={12} opacity={1} pointerEvents="none">
        地盘
      </text>

      {/* 分隔线 */}
      <circle cx={cx} cy={cy} r={earthR} fill="none" stroke="#3a3a5e" strokeWidth={0.5} />

      {/* 内圈：八卦 */}
      <circle cx={cx} cy={cy} r={baguaR} fill="none" stroke="#3a3a5e" strokeWidth={0.5} />
      {BAGUA_INNER.map((name, i) => {
        const deg = BAGUA_DEGREES[i];
        const pos = polarToXY((baguaR + coreR) / 2, deg);
        return (
          <text
            key={`bagua-${name}`}
            x={pos.x}
            y={pos.y}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#9a7acc"
            fontSize={16}
            fontWeight="bold"
            transform={`rotate(${deg}, ${pos.x}, ${pos.y})`}
            pointerEvents="none"
          >
            {name}
          </text>
        );
      })}

      {/* 核心圈 */}
      <circle cx={cx} cy={cy} r={coreR} fill="#0f0f23" stroke="#4a4a6e" strokeWidth={0.5} />
      </g>

      {/* 指针（朝向线，绝对朝向不随盘面转） */}
      {(() => {
        const needleEnd = polarToXY(heavenR - 4, degree);
        const needleStart = polarToXY(coreR + 2, (degree + 180) % 360);
        return (
          <g>
            <line
              x1={needleStart.x}
              y1={needleStart.y}
              x2={needleEnd.x}
              y2={needleEnd.y}
              stroke="#ff4444"
              strokeWidth={2}
              strokeLinecap="round"
            />
            {/* 针尖三角 */}
            <circle cx={needleEnd.x} cy={needleEnd.y} r={3} fill="#ff4444" />
            {/* 指针旁度数 */}
            <text
              x={needleEnd.x}
              y={needleEnd.y - 10}
              textAnchor="middle"
              fill="#fbbf24"
              fontSize={18}
              fontWeight="bold"
              pointerEvents="none"
            >
              {degree.toFixed(1)}°
            </text>
          </g>
        );
      })()}

      {/* 中心文字 */}
      <text x={cx} y={cy - 6} textAnchor="middle" fill="#e0e0e0" fontSize={size * 0.028} pointerEvents="none">
        {sitting ? `坐${sitting}` : `${degree.toFixed(1)}°`}
      </text>
      <text x={cx} y={cy + 8} textAnchor="middle" fill="#aaa" fontSize={size * 0.022} pointerEvents="none">
        {facing ? `向${facing}` : ''}
      </text>

      {/* 北标记 */}
      <text x={cx} y={cy - heavenR + 2} textAnchor="middle" fill="#ff6666" fontSize={12} fontWeight="bold" pointerEvents="none">
        北
      </text>

      {/* 当前角度标注 */}
      <text x={cx} y={cy - heavenR + 18} textAnchor="middle" fill="#fbbf24" fontSize={18} fontWeight="bold" pointerEvents="none">
        坐向: {formatDirection(degree)}
      </text>
    </svg>
  );
}
