/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 十神分布饼图组件：展示五组十神力量比例
 * - 生我（正印/偏印）、我生（食神/伤官）、克我（正官/七杀）、我克（正财/偏财）、同类（比肩/劫财）
 * - 悬停tooltip显示具体十神分值
 * - 支持compact模式
 * - 用神/忌神相关十神特殊标记
 */

import React, { useState, useCallback, useMemo } from "react";

interface BaziShishenChartProps {
  tenGodScores: Record<string, number>;
  /** 喜用神五行列表 */
  xiElements?: string[];
  /** 忌神五行列表 */
  jiElements?: string[];
  /** 日主五行（用于判定十神喜忌归属） */
  dayElement?: string;
  compact?: boolean;
  /** 四柱数据（用于各柱分布） */
  chart?: { year: { gan: string; zhi: string; tenDeityGan?: string; tenDeityZhiHidden?: string[] };
           month: { gan: string; zhi: string; tenDeityGan?: string; tenDeityZhiHidden?: string[] };
           day: { gan: string; zhi: string; tenDeityGan?: string; tenDeityZhiHidden?: string[] };
           hour: { gan: string; zhi: string; tenDeityGan?: string; tenDeityZhiHidden?: string[] } };
  /** 大运十神 */
  dayunShishen?: string;
  /** 流年十神 */
  liunianShishen?: string;
}

// 十神五组分类
const GROUPS = [
  { name: "生我", gods: ["正印", "偏印"], color: "#22c55e", lightColor: "#4ade80", meaning: "印星·代表学业、长辈庇护、母亲" },
  { name: "我生", gods: ["食神", "伤官"], color: "#f59e0b", lightColor: "#fbbf24", meaning: "食伤·代表才华、子女、表达输出" },
  { name: "克我", gods: ["正官", "七杀"], color: "#ef4444", lightColor: "#f87171", meaning: "官杀·代表事业、约束力、地位" },
  { name: "我克", gods: ["正财", "偏财"], color: "#3b82f6", lightColor: "#60a5fa", meaning: "财星·代表财富、欲望、控制力" },
  { name: "同类", gods: ["比肩", "劫财"], color: "#8b5cf6", lightColor: "#a78bfa", meaning: "比劫·代表竞争、合作、自我意识" },
];

// 十神含义
const SHISHEN_MEANINGS: Record<string, string> = {
  "正印": "慈祥仁慧·主学业文采·代表母亲", 
  "偏印": "孤独超然·主宗教艺术·代表继母",
  "食神": "福禄口福·主才华子女·温和之星", 
  "伤官": "聪明叛逆·主技艺口才·傲气之星",
  "正官": "光明正大·主事业名声·代表丈夫", 
  "七杀": "权威刷力·主竞争权力·偏激之星",
  "正财": "勤俭稳定·主财富妻子·踏实之星", 
  "偏财": "偶得横财·主交际父亲·慷慨之星",
  "比肩": "独立自主·主兄弟朋友·竞争之星", 
  "劫财": "冲动好夺·主破财争夺·合作之星",
};

// 五行对应十神映射（日主五行 -> 十神属于哪个五行关系）
// 根据十神名推断其五行关系，而非依赖日主五行
const GOD_TO_GROUP: Record<string, number> = {
  "正印": 0, "偏印": 0,
  "食神": 1, "伤官": 1,
  "正官": 2, "七杀": 2,
  "正财": 3, "偏财": 3,
  "比肩": 4, "劫财": 4,
};

// 判定某十神是否为喜/忌（简化：基于五行生克关系）
function getGodRole(
  god: string,
  xiElements?: string[],
  jiElements?: string[],
  dayElement?: string
): "xi" | "ji" | "neutral" {
  if (!dayElement || (!xiElements?.length && !jiElements?.length)) return "neutral";

  // 十神与五行的对应（基于日主五行推导）
  // 生我：印星五行 = 生我者
  // 我生：食伤五行 = 我生者
  // 克我：官杀五行 = 克我者
  // 我克：财星五行 = 我克者
  // 同类：比劫五行 = 同我者
  const WUXING_CYCLE: Record<string, string> = {
    "木": "火", "火": "土", "土": "金", "金": "水", "水": "木",
  };
  const WUXING_SHENG: Record<string, string> = {
    "木": "水", "火": "木", "土": "火", "金": "土", "水": "金",
  };
  const WUXING_KE: Record<string, string> = {
    "木": "金", "火": "水", "土": "木", "金": "火", "水": "土",
  };
  const WUXING_BEI_KE: Record<string, string> = {
    "木": "土", "火": "金", "土": "水", "金": "木", "水": "火",
  };

  const groupIdx = GOD_TO_GROUP[god];
  if (groupIdx === undefined) return "neutral";

  let godElement = "";
  switch (groupIdx) {
    case 0: godElement = WUXING_SHENG[dayElement] || ""; break; // 印星 = 生我者
    case 1: godElement = WUXING_CYCLE[dayElement] || ""; break; // 食伤 = 我生者
    case 2: godElement = WUXING_KE[dayElement] || ""; break;    // 官杀 = 克我者
    case 3: godElement = WUXING_BEI_KE[dayElement] || ""; break; // 财星 = 我克者
    case 4: godElement = dayElement; break;                      // 比劫 = 同我者
  }

  if (xiElements?.includes(godElement)) return "xi";
  if (jiElements?.includes(godElement)) return "ji";
  return "neutral";
}

// SVG辅助函数：极坐标转直角坐标
function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

// 生成饼图扇区SVG路径
function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

export const BaziShishenChart: React.FC<BaziShishenChartProps> = ({
  tenGodScores,
  xiElements,
  jiElements,
  dayElement,
  compact = false,
  chart,
  dayunShishen,
  liunianShishen,
}) => {
  const [hoveredGroup, setHoveredGroup] = useState<number | null>(null);
  const [hoveredGod, setHoveredGod] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [selectedGroup, setSelectedGroup] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'pie' | 'bar'>('pie');

  // 计算每组总分
  const groupScores = GROUPS.map((g) => ({
    ...g,
    score: g.gods.reduce((sum, god) => sum + (tenGodScores[god] || 0), 0),
    godDetails: g.gods.map((god) => ({
      name: god,
      score: tenGodScores[god] || 0,
      role: getGodRole(god, xiElements, jiElements, dayElement),
    })),
  }));

  const totalScore = groupScores.reduce((sum, g) => sum + g.score, 0);

  // 各柱分布计算
  const pillarDistribution = useMemo(() => {
    if (!chart) return null;
    const pillars = [
      { name: '年柱', data: chart.year },
      { name: '月柱', data: chart.month },
      { name: '日柱', data: chart.day },
      { name: '时柱', data: chart.hour },
    ];
    return pillars.map(p => ({
      name: p.name,
      gods: Object.entries(tenGodScores)
        .filter(([god]) => p.data.tenDeityGan === god || p.data.tenDeityZhiHidden?.includes(god))
        .map(([god]) => god),
    }));
  }, [chart, tenGodScores]);

  if (totalScore === 0) {
    return (
      <div className="flex items-center justify-center py-4 text-[10px] text-slate-500 italic">
        十神分值数据暂无
      </div>
    );
  }

  // SVG参数
  const size = compact ? 140 : 200;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = compact ? 55 : 75;
  const innerR = compact ? 25 : 35; // 环形图
  const labelR = outerR + (compact ? 14 : 18);

  // 计算扇区角度
  let currentAngle = 0;
  const sectors = groupScores.map((g, i) => {
    const angle = (g.score / totalScore) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle = endAngle;
    const midAngle = startAngle + angle / 2;
    return { ...g, startAngle, endAngle, angle, midAngle, index: i };
  });

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }, []);

  return (
    <div className="relative" onMouseMove={handleMouseMove}>
      {/* 视图切换 */}
      {!compact && (
        <div className="flex gap-1 mb-2">
          <button
            onClick={() => setViewMode('pie')}
            className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
              viewMode === 'pie'
                ? 'bg-amber-600/30 text-amber-300 border border-amber-500/40'
                : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
            }`}
          >
            饼图
          </button>
          <button
            onClick={() => setViewMode('bar')}
            className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
              viewMode === 'bar'
                ? 'bg-amber-600/30 text-amber-300 border border-amber-500/40'
                : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
            }`}
          >
            柱状图
          </button>
        </div>
      )}

      {viewMode === 'pie' ? (
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width="100%"
        preserveAspectRatio="xMidYMid meet"
        className="mx-auto"
        style={{ overflow: "visible", maxWidth: size }}
      >
        {/* 扇区 */}
        {sectors.map((s) => {
          if (s.angle < 0.5) return null;
          const isHovered = hoveredGroup === s.index;
          const isSelected = selectedGroup === s.index;
          const hoverScale = isHovered ? 3 : (isSelected ? 2 : 0);
          const midRad = ((s.midAngle - 90) * Math.PI) / 180;
          const offsetX = hoverScale * Math.cos(midRad);
          const offsetY = hoverScale * Math.sin(midRad);

          // 外环扇区
          const outerPath = describeArc(
            cx + offsetX, cy + offsetY, outerR,
            s.startAngle, s.endAngle
          );
          // 内圆遮罩（环形效果）
          const innerPath = describeArc(
            cx + offsetX, cy + offsetY, innerR,
            s.startAngle, s.endAngle
          );

          return (
            <g key={s.index}>
              <path
                d={outerPath}
                fill={s.color}
                opacity={isHovered || isSelected ? 1 : 0.8}
                stroke={isSelected ? '#ffd700' : "#0a0a1f"}
                strokeWidth={isSelected ? 2.5 : 1.5}
                style={{ cursor: "pointer", transition: "opacity 0.2s" }}
                onMouseEnter={() => setHoveredGroup(s.index)}
                onMouseLeave={() => setHoveredGroup(null)}
                onClick={() => setSelectedGroup(selectedGroup === s.index ? null : s.index)}
              />
              <path d={innerPath} fill="#0a0a1f" pointerEvents="none" />
            </g>
          );
        })}

        {/* 中心文字 */}
        <text x={cx} y={cy - 4} textAnchor="middle" fill="#a0a0b0" fontSize={compact ? 7 : 9} fontFamily="sans-serif">
          十神分布
        </text>
        <text x={cx} y={cy + (compact ? 8 : 10)} textAnchor="middle" fill="#ffd700" fontSize={compact ? 9 : 11} fontWeight="bold" fontFamily="monospace">
          {totalScore.toFixed(0)}
        </text>

        {/* 标签 */}
        {sectors.map((s) => {
          if (s.angle < 8) return null; // 太小不显示标签
          const pos = polarToCartesian(cx, cy, labelR, s.midAngle);
          const pct = ((s.score / totalScore) * 100).toFixed(0);
          return (
            <text
              key={`label-${s.index}`}
              x={pos.x}
              y={pos.y}
              textAnchor={pos.x > cx ? "start" : "end"}
              fill={s.lightColor}
              fontSize={compact ? 7 : 9}
              fontFamily="sans-serif"
              fontWeight="bold"
              pointerEvents="none"
            >
              {s.name} {pct}%
            </text>
          );
        })}

        {/* 喜忌标记环（外圈小点） */}
        {!compact && sectors.flatMap((s) =>
          s.godDetails
            .filter((gd) => gd.role !== "neutral" && gd.score > 0)
            .map((gd, gi) => {
              const godAngle = s.startAngle + (s.angle * (gi + 0.5)) / s.gods.length;
              const dotPos = polarToCartesian(cx, cy, outerR + 4, godAngle);
              return (
                <circle
                  key={`dot-${gd.name}`}
                  cx={dotPos.x}
                  cy={dotPos.y}
                  r={2}
                  fill={gd.role === "xi" ? "#4ade80" : "#f87171"}
                  stroke={gd.role === "xi" ? "#22c55e" : "#ef4444"}
                  strokeWidth={0.5}
                />
              );
            })
        )}
      </svg>

      ) : (
        /* ── 柱状图视图 ── */
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="mx-auto" style={{ overflow: "visible" }}>
          {groupScores.map((g, i) => {
            const maxScore = Math.max(...groupScores.map(gs => gs.score), 1);
            const barH = (g.score / maxScore) * (size - 40);
            const barW = (size - 20) / groupScores.length - 4;
            const x = i * (barW + 4) + 10;
            const isSelected = selectedGroup === i;
            return (
              <g key={i} onClick={() => setSelectedGroup(isSelected ? null : i)} style={{ cursor: 'pointer' }}>
                <rect x={x} y={size - 20 - barH} width={barW} height={barH} rx={3}
                  fill={g.color} opacity={isSelected ? 1 : 0.7}
                  stroke={isSelected ? '#ffd700' : 'none'} strokeWidth={isSelected ? 1.5 : 0} />
                <text x={x + barW / 2} y={size - 8} textAnchor="middle" fill="#888" fontSize={8} fontFamily="sans-serif">{g.name}</text>
                <text x={x + barW / 2} y={size - 22 - barH} textAnchor="middle" fill={g.lightColor} fontSize={8} fontFamily="monospace" fontWeight="bold">{g.score}</text>
              </g>
            );
          })}
        </svg>
      )}

      {/* ── 点击展开的详细面板 ── */}
      {selectedGroup !== null && (
        <div
          className="mt-2 p-3 rounded-lg border"
          style={{
            backgroundColor: 'rgba(10,10,31,0.95)',
            borderColor: groupScores[selectedGroup]?.color + '60',
          }}
        >
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-bold" style={{ color: groupScores[selectedGroup]?.lightColor }}>
              {groupScores[selectedGroup]?.name}（{groupScores[selectedGroup]?.score.toFixed(0)}分）
            </span>
            <button
              onClick={() => setSelectedGroup(null)}
              className="text-slate-600 hover:text-slate-300 text-sm cursor-pointer bg-transparent border-none"
            >
              ✕
            </button>
          </div>

          {/* 五行关系说明 */}
          <div className="text-[11px] text-slate-400 mb-2 italic">
            {groupScores[selectedGroup]?.meaning}
          </div>

          {/* 迷你柱状图 */}
          <div className="flex items-end gap-3 h-10 mb-2 px-1">
            {groupScores[selectedGroup]?.godDetails.map(gd => {
              const maxScore = Math.max(...(groupScores[selectedGroup]?.godDetails.map(d => d.score) ?? [1]), 1);
              const h = Math.max(2, (gd.score / maxScore) * 32);
              return (
                <div key={gd.name} className="flex flex-col items-center gap-0.5 flex-1">
                  <span className="text-[11px] font-mono font-bold" style={{ color: groupScores[selectedGroup]?.lightColor }}>{gd.score}</span>
                  <div className="w-full rounded-t-sm" style={{ height: h, backgroundColor: groupScores[selectedGroup]?.color, opacity: gd.score > 0 ? 0.8 : 0.2 }} />
                  <span className="text-[11px]" style={{ color: gd.role === 'xi' ? '#4ade80' : gd.role === 'ji' ? '#f87171' : '#666' }}>{gd.name}</span>
                </div>
              );
            })}
          </div>

          {/* 各十神详情+含义 */}
          <div className="flex flex-col gap-1.5 mb-2">
            {groupScores[selectedGroup]?.godDetails.map(gd => (
              <div key={gd.name} className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="flex items-center gap-1">
                    <span style={{ color: gd.role === 'xi' ? '#4ade80' : gd.role === 'ji' ? '#f87171' : '#a0a0b0' }}>
                      {gd.name}
                    </span>
                    {gd.role === 'xi' && <span className="text-[11px] text-emerald-400 font-bold">喜</span>}
                    {gd.role === 'ji' && <span className="text-[11px] text-red-400 font-bold">忌</span>}
                  </span>
                  <span className="font-mono font-bold" style={{ color: groupScores[selectedGroup]?.lightColor }}>{gd.score}</span>
                </div>
                {gd.score > 0 && (
                  <div className="text-[11px] text-slate-500 pl-2">{SHISHEN_MEANINGS[gd.name] || ''}</div>
                )}
              </div>
            ))}
          </div>

          {/* 各柱分布 */}
          {pillarDistribution && (
            <div className="border-t border-slate-800/50 pt-1.5 mt-1.5">
              <div className="text-[11px] text-slate-500 mb-1">各柱分布</div>
              <div className="grid grid-cols-4 gap-1">
                {pillarDistribution.map(p => {
                  const godsInGroup = p.gods.filter(g =>
                    groupScores[selectedGroup]?.gods.includes(g)
                  );
                  return (
                    <div key={p.name} className="text-center">
                      <div className="text-[11px] text-slate-600">{p.name}</div>
                      <div className="text-[11px]" style={{ color: godsInGroup.length > 0 ? groupScores[selectedGroup]?.lightColor : '#333' }}>
                        {godsInGroup.length > 0 ? godsInGroup.join('·') : '-'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 大运/流年影响 */}
          {(dayunShishen || liunianShishen) && (
            <div className="border-t border-slate-800/50 pt-1.5 mt-1.5">
              <div className="text-[11px] text-slate-500 mb-1">大运/流年影响</div>
              <div className="flex gap-2 text-[11px]">
                {dayunShishen && groupScores[selectedGroup]?.gods.includes(dayunShishen) && (
                  <span style={{ color: groupScores[selectedGroup]?.lightColor }}>
                    大运: <strong>{dayunShishen}</strong>
                  </span>
                )}
                {liunianShishen && groupScores[selectedGroup]?.gods.includes(liunianShishen) && (
                  <span style={{ color: groupScores[selectedGroup]?.lightColor }}>
                    流年: <strong>{liunianShishen}</strong>
                  </span>
                )}
                {(!dayunShishen || !groupScores[selectedGroup]?.gods.includes(dayunShishen)) &&
                 (!liunianShishen || !groupScores[selectedGroup]?.gods.includes(liunianShishen)) && (
                  <span className="text-slate-600">当前大运/流年未涉及此组十神</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 图例（非compact模式） */}
      {!compact && (
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-2">
          {groupScores.map((g, i) => {
            const pct = ((g.score / totalScore) * 100).toFixed(0);
            return (
              <div
                key={i}
                className="flex items-center gap-1 cursor-pointer"
                onMouseEnter={() => setHoveredGroup(i)}
                onMouseLeave={() => setHoveredGroup(null)}
              >
                <div className="w-2 h-2 rounded-sm" style={{ backgroundColor: g.color }} />
                <span
                  className="text-[11px] font-sans"
                  style={{ color: hoveredGroup === i ? g.lightColor : "#666680" }}
                >
                  {g.name} {pct}%
                </span>
              </div>
            );
          })}
          {/* 喜忌图例 */}
          <div className="flex items-center gap-2 ml-2">
            <span className="flex items-center gap-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
              <span className="text-[11px] text-slate-500">喜</span>
            </span>
            <span className="flex items-center gap-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-red-400 inline-block" />
              <span className="text-[11px] text-slate-500">忌</span>
            </span>
          </div>
        </div>
      )}

      {/* 悬停Tooltip */}
      {hoveredGroup !== null && (
        <div
          className="absolute z-50 pointer-events-none"
          style={{
            left: mousePos.x + 12,
            top: mousePos.y - 10,
            transform: mousePos.x > (size / 2) ? "translateX(-110%)" : undefined,
          }}
        >
          <div
            className="rounded-lg border px-2.5 py-2 shadow-lg min-w-[120px]"
            style={{
              backgroundColor: "rgba(10,10,31,0.95)",
              borderColor: "rgba(255,255,255,0.1)",
            }}
          >
            <div className="text-[10px] font-bold mb-1" style={{ color: sectors[hoveredGroup]?.lightColor }}>
              {sectors[hoveredGroup]?.name}（{sectors[hoveredGroup]?.score.toFixed(0)}分）
            </div>
            <div className="flex flex-col gap-0.5">
              {sectors[hoveredGroup]?.godDetails.map((gd) => (
                <div key={gd.name} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1">
                    <span
                      className="text-[11px] font-sans"
                      style={{
                        color: hoveredGod === gd.name ? "#fff" : "#a0a0b0",
                      }}
                      onMouseEnter={() => setHoveredGod(gd.name)}
                      onMouseLeave={() => setHoveredGod(null)}
                    >
                      {gd.name}
                    </span>
                    {gd.role === "xi" && (
                      <span className="text-[11px] text-emerald-400 font-bold">喜</span>
                    )}
                    {gd.role === "ji" && (
                      <span className="text-[11px] text-red-400 font-bold">忌</span>
                    )}
                  </span>
                  <span className="text-[11px] font-mono font-bold" style={{ color: sectors[hoveredGroup]?.lightColor }}>
                    {gd.score}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BaziShishenChart;

// ============================================================================
// 十神影响力矩阵
// ============================================================================

interface ShishenMatrixProps {
  chart: { year: { gan: string; zhi: string; tenDeityGan?: string; tenDeityZhiHidden?: string[] };
           month: { gan: string; zhi: string; tenDeityGan?: string; tenDeityZhiHidden?: string[] };
           day: { gan: string; zhi: string; tenDeityGan?: string; tenDeityZhiHidden?: string[] };
           hour: { gan: string; zhi: string; tenDeityGan?: string; tenDeityZhiHidden?: string[] } };
  tenGodScores: Record<string, number>;
  dayunShishen?: string;  // 大运天干十神
  dayunDizhiShishen?: string; // 大运地支十神
  liunianShishen?: string; // 流年天干十神
}

const TENGODS_ALL = ['正官', '七杀', '正印', '偏印', '正财', '偏财', '食神', '伤官', '比肩', '劫财'];
const TENGOD_JIXIONG: Record<string, 'ji' | 'xiong'> = {
  '正官': 'ji', '正印': 'ji', '正财': 'ji', '食神': 'ji',
  '七杀': 'xiong', '偏印': 'xiong', '偏财': 'xiong', '伤官': 'xiong',
  '比肩': 'ji', '劫财': 'xiong',
};

function getGodInPillar(god: string, pillar: { gan: string; tenDeityGan?: string; tenDeityZhiHidden?: string[] }): 'strong' | 'weak' | 'none' {
  if (pillar.tenDeityGan === god) return 'strong';
  if (pillar.tenDeityZhiHidden?.includes(god)) return 'weak';
  return 'none';
}

export function ShishenInfluenceMatrix({ chart, tenGodScores, dayunShishen, dayunDizhiShishen, liunianShishen }: ShishenMatrixProps) {
  const pillars = [
    { name: '年柱', data: chart.year },
    { name: '月柱', data: chart.month },
    { name: '日柱', data: chart.day },
    { name: '时柱', data: chart.hour },
  ];

  const columns: { label: string; getGod: (god: string) => 'strong' | 'weak' | 'none' }[] = [
    ...pillars.map(pl => ({
      label: pl.name,
      getGod: (god: string) => getGodInPillar(god, pl.data),
    })),
    {
      label: '大运',
      getGod: (god: string) => {
        if (dayunShishen === god) return 'strong';
        if (dayunDizhiShishen === god) return 'weak';
        return 'none';
      },
    },
    {
      label: '流年',
      getGod: (god: string) => liunianShishen === god ? 'strong' : 'none',
    },
  ];

  return (
    <div className="overflow-x-auto custom-scrollbar">
      <table className="w-full text-[10px] border-collapse">
        <thead>
          <tr>
            <th className="text-left py-1 px-1.5 text-slate-500 font-sans border-b border-[#1a1a3e]">十神</th>
            {columns.map(col => (
              <th key={col.label} className="text-center py-1 px-1 text-slate-500 font-sans border-b border-[#1a1a3e]">{col.label}</th>
            ))}
            <th className="text-center py-1 px-1 text-slate-500 font-sans border-b border-[#1a1a3e]">分值</th>
          </tr>
        </thead>
        <tbody>
          {TENGODS_ALL.map(god => {
            const jx = TENGOD_JIXIONG[god] || 'ji';
            const godColor = jx === 'ji' ? '#4ade80' : '#f87171';
            const score = tenGodScores[god] || 0;
            return (
              <tr key={god} className="border-b border-[#111127] hover:bg-[#15152a]/50">
                <td className="py-1 px-1.5 font-bold" style={{ color: godColor }}>{god}</td>
                {columns.map(col => {
                  const status = col.getGod(god);
                  return (
                    <td key={col.label} className="text-center py-1 px-1">
                      {status === 'strong' ? (
                        <span style={{ color: godColor }} className="font-bold">●</span>
                      ) : status === 'weak' ? (
                        <span style={{ color: godColor, opacity: 0.6 }}>☆</span>
                      ) : (
                        <span className="text-slate-700">-</span>
                      )}
                    </td>
                  );
                })}
                <td className="text-center py-1 px-1 font-mono font-bold" style={{ color: score > 0 ? godColor : '#333' }}>
                  {score}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-600">
        <span>●有力 ☆无力 -无</span>
        <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />吉神</span>
        <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-red-400 inline-block" />凶神</span>
      </div>
    </div>
  );
}
