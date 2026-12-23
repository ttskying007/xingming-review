/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * §3 铁板神数 + 邵子神数 + 皇极经世 三栏 — 报告Section组件
 *
 * 三栏并排布局 (CSS Grid 3列)：
 *   铁板神数 | 邵子神数 | 皇极经世
 */

import React, { useMemo, useState, memo } from 'react';
import type { TiebanResult, TiebanClauseMatch } from '../../../engine/tieban/tieban_engine.ts';
import type { ShaoziResult, ShaoziClauseMatch } from '../../../engine/shaozi/shaozi_engine.ts';
import type { HuangjiResult, HuangjiYearScore } from '../../../engine/huangji/huangji_engine.ts';
import type { HuangjiClauseMatch } from '../../../engine/huangji/huangji_clause_matcher.ts';
import type { TiyongAnalysis, FullTiyongAnalysis } from '../../../engine/huangji/huangji_tiyong.ts';
import type { MonthlyHexagram } from '../../../engine/huangji/huangji_monthly.ts';
import type { KinshipInput } from '../../../engine/types.ts';
import { HEXAGRAM_MAP } from '../../../engine/huangji/huangji_hexagrams.ts';
import { TRIGRAM_LINES } from '../../../engine/huangji/huangji_utils.ts';

// ═══════════════════════════════════════════
// Props
// ═══════════════════════════════════════════

export interface NumerologySectionProps {
  tiebanResult?: TiebanResult;
  shaoziResult?: ShaoziResult;
  huangjiResult?: HuangjiResult;
  kinship?: KinshipInput;
}

// ═══════════════════════════════════════════
// 样式常量
// ═══════════════════════════════════════════

const SECTION_BG = 'rgba(7, 11, 26, 0.6)';
const COL_BG = 'rgba(255,255,255,0.015)';
const BORDER = 'rgba(217, 119, 6, 0.15)';
const GOLD = '#d97706';
const VIOLET = '#6366f1';
const TEXT_DIM = 'rgba(248,250,252,0.55)';
const TEXT_MID = 'rgba(248,250,252,0.75)';
const TEXT_BRIGHT = '#f8fafc';

// ═══════════════════════════════════════════
// CSS keyframes (注入变爻闪烁动画)
// ═══════════════════════════════════════════

const PULSE_STYLE_ID = 'numerology-pulse-keyframes';
if (typeof document !== 'undefined' && !document.getElementById(PULSE_STYLE_ID)) {
  const style = document.createElement('style');
  style.id = PULSE_STYLE_ID;
  style.textContent = `
@keyframes yao-pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
.yao-bian-anim { animation: yao-pulse 1.6s ease-in-out infinite; }
`;
  document.head.appendChild(style);
}

// ═══════════════════════════════════════════
// 通用列组件
// ═══════════════════════════════════════════

const Column: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => (
  <div style={{
    backgroundColor: COL_BG, border: `1px solid ${BORDER}`,
    borderRadius: 10, padding: '14px 14px 12px',
    display: 'flex', flexDirection: 'column', gap: 8,
  }}>
    <div style={{ textAlign: 'center', borderBottom: `1px solid ${BORDER}`, paddingBottom: 8, marginBottom: 2 }}>
      <div style={{ fontSize: '0.88rem', fontWeight: 700, color: GOLD, fontFamily: 'var(--font-serif)' }}>{title}</div>
      {subtitle && <div style={{ fontSize: '0.68rem', color: TEXT_DIM, marginTop: 2 }}>{subtitle}</div>}
    </div>
    {children}
  </div>
);

// ═══════════════════════════════════════════
// 通用键值对行
// ═══════════════════════════════════════════

const KV: React.FC<{ label: string; value: string | number; color?: string; bold?: boolean }> = ({ label, value, color, bold }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '0.78rem' }}>
    <span style={{ color: TEXT_DIM }}>{label}</span>
    <span style={{ color: color ?? TEXT_BRIGHT, fontWeight: bold ? 700 : 400 }}>{value}</span>
  </div>
);

// ═══════════════════════════════════════════
// 条文列表组件 (memo + 搜索/筛选/排序)
// ═══════════════════════════════════════════

interface ClauseItem {
  id: number;
  text: string;
  extra?: string;
  domain?: string;
  confidence?: number;
}

const DOMAIN_FILTERS = ['全部', '六亲', '父母', '兄弟', '配偶', '子女', '事业', '财运', '婚姻', '健康', 'kinship', 'father', 'mother', 'spouse', 'children', 'sibling', 'destiny', 'annual'];

const ClauseList = memo<{ title: string; clauses: ClauseItem[] }>(({ title, clauses }) => {
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState('全部');
  const [sortBy, setSortBy] = useState<'default' | 'confidence' | 'id'>('default');
  const [showFilters, setShowFilters] = useState(false);

  if (clauses.length === 0) return null;

  // 过滤+排序
  let filtered = clauses;
  if (domainFilter !== '全部') {
    filtered = filtered.filter(c => (c.domain ?? c.extra ?? '').toLowerCase().includes(domainFilter.toLowerCase()));
  }
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(c => c.text.toLowerCase().includes(q) || String(c.id).includes(q));
  }
  if (sortBy === 'confidence') {
    filtered = [...filtered].sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0));
  } else if (sortBy === 'id') {
    filtered = [...filtered].sort((a, b) => a.id - b.id);
  }

  // 高亮关键词
  const highlightText = (text: string, query: string) => {
    if (!query.trim()) return text;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <span style={{ backgroundColor: 'rgba(245,158,11,0.3)', color: '#fbbf24', borderRadius: 2, padding: '0 1px' }}>
          {text.slice(idx, idx + query.length)}
        </span>
        {text.slice(idx + query.length)}
      </>
    );
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
        <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600 }}>{title}({filtered.length})</div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          style={{
            background: 'none', border: `1px solid ${BORDER}`, borderRadius: 3,
            color: showFilters ? GOLD : TEXT_DIM, fontSize: '0.6rem', padding: '1px 6px', cursor: 'pointer',
          }}
        >
          {showFilters ? '收起' : '筛选'}
        </button>
      </div>
      {showFilters && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 6 }}>
          <input
            type="text"
            placeholder="搜索条文..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              background: 'rgba(255,255,255,0.04)', border: `1px solid ${BORDER}`, borderRadius: 4,
              color: TEXT_BRIGHT, fontSize: '0.7rem', padding: '3px 8px', outline: 'none',
            }}
          />
          <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
            {['全部', '六亲', '事业', '财运', '婚姻', '健康'].map(d => (
              <button
                key={d}
                onClick={() => setDomainFilter(d)}
                style={{
                  background: domainFilter === d ? 'rgba(217,119,6,0.15)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${domainFilter === d ? GOLD + '44' : BORDER}`,
                  borderRadius: 3, color: domainFilter === d ? GOLD : TEXT_DIM,
                  fontSize: '0.6rem', padding: '1px 6px', cursor: 'pointer',
                }}
              >
                {d}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 4, fontSize: '0.6rem', color: TEXT_DIM }}>
            排序:
            {(['default', 'confidence', 'id'] as const).map(s => (
              <button
                key={s}
                onClick={() => setSortBy(s)}
                style={{
                  background: sortBy === s ? 'rgba(99,102,241,0.12)' : 'none',
                  border: `1px solid ${sortBy === s ? VIOLET + '44' : BORDER}`,
                  borderRadius: 3, color: sortBy === s ? VIOLET : TEXT_DIM,
                  fontSize: '0.58rem', padding: '1px 5px', cursor: 'pointer',
                }}
              >
                {s === 'default' ? '默认' : s === 'confidence' ? '置信度' : 'ID'}
              </button>
            ))}
          </div>
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {filtered.slice(0, 10).map((c, i) => (
          <div key={i} style={{
            fontSize: '0.72rem', color: TEXT_MID, padding: '3px 8px',
            backgroundColor: 'rgba(99,102,241,0.04)', borderRadius: 4,
            borderLeft: `2px solid ${VIOLET}33`,
          }}>
            <span style={{ color: VIOLET, fontSize: '0.65rem' }}>#{c.id}</span>{' '}
            {highlightText(c.text, search.trim())}
            {c.extra && <span style={{ color: TEXT_DIM, marginLeft: 4 }}>({c.extra})</span>}
          </div>
        ))}
      </div>
    </div>
  );
});
ClauseList.displayName = 'ClauseList';

// ═══════════════════════════════════════════
// 六亲验证组件 (memo)
// ═══════════════════════════════════════════

const KinshipVerification = memo<{
  kinship?: KinshipInput;
  clauses: { id: number; domain: string; clause: string }[];
  systemName: string;
}>(({ kinship, clauses, systemName }) => {
  if (!kinship) return null;

  const kinshipClauses = useMemo(() => clauses.filter(c =>
    ['六亲', '父母', '兄弟', '配偶', '子女', 'kinship'].some(k => c.domain?.includes(k))
  ), [clauses]);

  const items: { label: string; status: string }[] = [];
  if (kinship.fatherZodiac) items.push({ label: '父', status: kinshipClauses.length > 0 ? '✓' : '?' });
  if (kinship.motherZodiac) items.push({ label: '母', status: kinshipClauses.length > 1 ? '✓' : '?' });
  if (kinship.spouseZodiac) items.push({ label: '配偶', status: kinshipClauses.length > 2 ? '✓' : '?' });
  if (kinship.siblingCount !== undefined) items.push({ label: '兄弟', status: kinshipClauses.length > 0 ? '✓' : '?' });

  if (items.length === 0) return null;

  return (
    <div>
      <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 4 }}>六亲验证</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {items.map(item => (
          <span key={item.label} style={{
            padding: '2px 8px', borderRadius: 4, fontSize: '0.68rem',
            backgroundColor: item.status === '✓' ? 'rgba(34,197,94,0.08)' : 'rgba(255,255,255,0.03)',
            border: `1px solid ${item.status === '✓' ? 'rgba(34,197,94,0.2)' : BORDER}`,
            color: item.status === '✓' ? '#22c55e' : TEXT_DIM,
          }}>
            {item.label}{item.status}
          </span>
        ))}
      </div>
    </div>
  );
});
KinshipVerification.displayName = 'KinshipVerification';

// ═══════════════════════════════════════════
// 卦象SVG组件 — 六爻图形化展示 (memo + 增强)
// ═══════════════════════════════════════════

const TRIGRAM_NAMES = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];
const YAO_POSITION_LABELS = ['初', '二', '三', '四', '五', '上'];

/** 从卦名解析上下卦 */
function parseHexagram(guaName: string): { upper: string; lower: string } | null {
  const hex = HEXAGRAM_MAP[guaName];
  if (hex) return { upper: hex.upperTrigram, lower: hex.lowerTrigram };
  for (const t of TRIGRAM_NAMES) {
    if (guaName.startsWith(t)) return { upper: t, lower: guaName.length > 1 ? guaName[guaName.length - 1] : t };
  }
  return null;
}

/** 获取六爻阴阳（1=阳, 0=阴），从初爻到上爻 */
function getYaoLines(upper: string, lower: string): number[] {
  const upperBits = TRIGRAM_LINES[upper] ?? 0;
  const lowerBits = TRIGRAM_LINES[lower] ?? 0;
  return [
    (lowerBits >> 2) & 1,
    (lowerBits >> 1) & 1,
    lowerBits & 1,
    (upperBits >> 2) & 1,
    (upperBits >> 1) & 1,
    upperBits & 1,
  ];
}

const HexagramSVG = memo<{
  guaName: string;
  bianYao?: number;
  label?: string;
  width?: number;
  tiYong?: 'ti' | 'yong';  // 体卦/用卦标记
}>(({ guaName, bianYao, label, width = 72, tiYong }) => {
  const parsed = useMemo(() => parseHexagram(guaName), [guaName]);
  const guaData = useMemo(() => HEXAGRAM_MAP[guaName], [guaName]);

  if (!parsed) {
    return (
      <div style={{ textAlign: 'center', padding: '8px 0' }}>
        <div style={{ fontSize: '0.72rem', color: TEXT_DIM }}>{guaName}（卦象数据暂缺）</div>
      </div>
    );
  }
  const { upper, lower } = parsed;
  const yaos = useMemo(() => getYaoLines(upper, lower), [upper, lower]);
  const h = 100;
  const lineW = 48;
  const gap = 8;
  const padX = (width - lineW) / 2;

  // 体卦: 绿色实线边框; 用卦: 蓝色虚线边框
  const borderColor = tiYong === 'ti' ? '#22c55e' : tiYong === 'yong' ? '#3b82f6' : 'transparent';
  const borderStyle = tiYong === 'yong' ? 'dashed' : 'solid';
  const borderWrap = tiYong ? { border: `1.5px ${borderStyle} ${borderColor}`, borderRadius: 6, padding: '4px 2px' } : {};

  return (
    <div style={{ textAlign: 'center', ...borderWrap }}>
      {label && (
        <div style={{ fontSize: '0.62rem', color: tiYong === 'ti' ? '#22c55e' : tiYong === 'yong' ? '#3b82f6' : TEXT_DIM, marginBottom: 2, fontWeight: 600 }}>
          {label}{tiYong && `(${tiYong === 'ti' ? '体' : '用'})`}
        </div>
      )}
      <svg viewBox={`0 0 ${width + 16} ${h}`} width={width + 16} height={h} style={{ display: 'block', margin: '0 auto' }}>
        {/* 上卦/下卦标注 */}
        <text x={width + 12} y={16} textAnchor="end" fill={TEXT_DIM} fontSize={6.5} fontFamily="serif">上:{upper}</text>
        <text x={width + 12} y={58} textAnchor="end" fill={TEXT_DIM} fontSize={6.5} fontFamily="serif">下:{lower}</text>
        {/* 六爻 */}
        {yaos.map((isYang, i) => {
          const y = h - 18 - i * 12;
          const isBian = bianYao === i + 1;
          const color = isBian ? '#f59e0b' : (isYang ? '#e2e8f0' : '#64748b');
          const sw = isBian ? 2.5 : 2;
          return (
            <g key={i} className={isBian ? 'yao-bian-anim' : ''}>
              {/* 爻位标注 */}
              <text x={2} y={y + 3} fill={isBian ? '#f59e0b' : TEXT_DIM} fontSize={5.5} fontWeight={isBian ? 'bold' : 'normal'}>
                {YAO_POSITION_LABELS[i]}
              </text>
              {isYang ? (
                <line x1={padX + 6} y1={y} x2={padX + lineW + 6} y2={y} stroke={color} strokeWidth={sw} strokeLinecap="round" />
              ) : (
                <>
                  <line x1={padX + 6} y1={y} x2={padX + lineW / 2 + 6 - gap / 2} y2={y} stroke={color} strokeWidth={sw} strokeLinecap="round" />
                  <line x1={padX + lineW / 2 + 6 + gap / 2} y1={y} x2={padX + lineW + 6} y2={y} stroke={color} strokeWidth={sw} strokeLinecap="round" />
                </>
              )}
              {isBian && (
                <>
                  <circle cx={padX + lineW + 12} cy={y} r={2.5} fill="#f59e0b" />
                  <text x={padX + lineW + 17} y={y + 3} fill="#f59e0b" fontSize={5.5} fontWeight="bold">变</text>
                </>
              )}
            </g>
          );
        })}
        {/* 卦名 */}
        <text x={(width + 16) / 2} y={h - 7} textAnchor="middle" fill={GOLD} fontSize={9} fontWeight="bold" fontFamily="serif">{guaName}</text>
        {/* 卦辞 */}
        {guaData?.description && (
          <text x={(width + 16) / 2} y={h} textAnchor="middle" fill={TEXT_DIM} fontSize={5} fontFamily="serif">
            {guaData.description.length > 12 ? guaData.description.slice(0, 12) + '…' : guaData.description}
          </text>
        )}
      </svg>
    </div>
  );
});
HexagramSVG.displayName = 'HexagramSVG';

// ═══════════════════════════════════════════
// 皇极卦象演变链组件 (memo)
// ═══════════════════════════════════════════

const HexagramEvolutionChain = memo<{ result: HuangjiResult }>(({ result }) => {
  const chain = useMemo(() => {
    const natalHex = HEXAGRAM_MAP[result.natalGua];
    let bianGuaName: string | null = null;
    if (natalHex && result.bianYao >= 1 && result.bianYao <= 6) {
      const yaos = getYaoLines(natalHex.upperTrigram, natalHex.lowerTrigram);
      yaos[result.bianYao - 1] = yaos[result.bianYao - 1] === 1 ? 0 : 1;
      const newLower = yaos.slice(0, 3);
      const newUpper = yaos.slice(3, 6);
      const lowerBits = (newLower[0] << 2) | (newLower[1] << 1) | newLower[2];
      const upperBits = (newUpper[0] << 2) | (newUpper[1] << 1) | newUpper[2];
      for (const [name, hex] of Object.entries(HEXAGRAM_MAP)) {
        const hLower = TRIGRAM_LINES[hex.lowerTrigram] ?? -1;
        const hUpper = TRIGRAM_LINES[hex.upperTrigram] ?? -1;
        if (hLower === lowerBits && hUpper === upperBits) {
          bianGuaName = name;
          break;
        }
      }
    }

    const items: { guaName: string; bianYao?: number; label: string; color: string }[] = [];
    items.push({ guaName: result.natalGua, bianYao: result.bianYao, label: '本命卦', color: GOLD });
    if (bianGuaName) {
      items.push({ guaName: bianGuaName, label: '变卦', color: '#a78bfa' });
    }
    items.push({ guaName: result.annualGua, label: '值年卦', color: VIOLET });

    if (result.dayunSystem) {
      const currentDayun = result.dayunSystem.dayunHexagrams.find(
        d => d.startAge <= 40 && d.endAge >= 40
      );
      if (currentDayun && currentDayun.hexagram !== result.natalGua && currentDayun.hexagram !== result.annualGua) {
        items.splice(1, 0, {
          guaName: currentDayun.hexagram,
          bianYao: currentDayun.changingYao,
          label: `运卦(${currentDayun.startAge}-${currentDayun.endAge}岁)`,
          color: '#34d399',
        });
      }
    }
    return items;
  }, [result]);

  return (
    <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 8, marginTop: 4 }}>
      <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 6 }}>卦象演变链</div>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'center', gap: 4, flexWrap: 'wrap' }}>
        {chain.map((item, i) => (
          <React.Fragment key={i}>
            <div style={{ textAlign: 'center', minWidth: 60 }}>
              <div style={{ fontSize: '0.62rem', color: item.color, fontWeight: 600, marginBottom: 2 }}>{item.label}</div>
              <HexagramSVG guaName={item.guaName} bianYao={item.bianYao} width={60} />
            </div>
            {i < chain.length - 1 && (
              <div style={{ display: 'flex', alignItems: 'center', paddingTop: 16 }}>
                <svg width={20} height={12} viewBox="0 0 20 12">
                  <path d="M0,6 L14,6 M10,2 L16,6 L10,10" fill="none" stroke={TEXT_DIM} strokeWidth={1.2} />
                </svg>
              </div>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
});
HexagramEvolutionChain.displayName = 'HexagramEvolutionChain';

// ═══════════════════════════════════════════
// 三系统对比雷达图
// ═══════════════════════════════════════════

interface RadarDimension { label: string; key: string; }
const RADAR_DIMS: RadarDimension[] = [
  { label: '六亲', key: 'kinship' },
  { label: '事业', key: 'career' },
  { label: '财运', key: 'wealth' },
  { label: '婚姻', key: 'marriage' },
  { label: '健康', key: 'health' },
];

function estimateDimensionScores(
  tieban?: TiebanResult, shaozi?: ShaoziResult, huangji?: HuangjiResult
): { tieban: number[]; shaozi: number[]; huangji: number[] } {
  const calc = (clauses: { domain?: string; category?: string; confidence?: number }[], score: number): number[] => {
    const domainMap: Record<string, number[]> = {};
    clauses.forEach(c => {
      const d = (c.domain ?? c.category ?? '').toLowerCase();
      const conf = c.confidence ?? 0.7;
      for (const dim of RADAR_DIMS) {
        if (d.includes(dim.key) || d.includes(dim.label) ||
          (dim.key === 'kinship' && ['六亲', '父母', '兄弟', '配偶', '子女', 'father', 'mother', 'spouse', 'children', 'sibling'].some(k => d.includes(k)))) {
          if (!domainMap[dim.key]) domainMap[dim.key] = [];
          domainMap[dim.key].push(conf * 100);
        }
      }
    });
    return RADAR_DIMS.map(dim => {
      const vals = domainMap[dim.key];
      if (vals && vals.length > 0) return Math.min(100, vals.reduce((a, b) => a + b, 0) / vals.length + score * 0.3);
      // B732：兕底分支去随机抖动（B706 同类伪量化）：同一命例雷达值必须确定，
      // 用 score*0.6 固定折减兕底，不叠 Math.random
      return Math.max(20, Math.round(score * 0.6));
    });
  };

  return {
    tieban: calc((tieban?.clauses ?? []) as any[], tieban?.score ?? 50),
    shaozi: calc((shaozi?.clauses ?? []) as any[], shaozi?.score ?? 50),
    huangji: calc(((huangji?.matchedClauses ?? []) as any[]).map((c: any) => ({ domain: c.guaSource, confidence: c.confidence })), huangji?.score ?? huangji?.finalScore ?? 50),
  };
}

const SystemRadarChart = memo<{
  tieban?: TiebanResult; shaozi?: ShaoziResult; huangji?: HuangjiResult;
}>(({ tieban, shaozi, huangji }) => {
  const scores = useMemo(() => estimateDimensionScores(tieban, shaozi, huangji), [tieban, shaozi, huangji]);

  // 一致性计算
  const consistency = useMemo(() => {
    let totalDiff = 0;
    let count = 0;
    for (let i = 0; i < 5; i++) {
      const vals = [scores.tieban[i], scores.shaozi[i], scores.huangji[i]];
      const avg = vals.reduce((a, b) => a + b, 0) / 3;
      totalDiff += vals.reduce((a, v) => a + Math.abs(v - avg), 0) / 3;
      count++;
    }
    const avgDiff = totalDiff / count;
    return Math.max(0, Math.min(100, 100 - avgDiff * 2));
  }, [scores]);

  const cx = 80, cy = 70, maxR = 55;
  const angleStep = (2 * Math.PI) / 5;
  const startAngle = -Math.PI / 2;

  const getPoint = (dimIdx: number, value: number) => {
    const angle = startAngle + dimIdx * angleStep;
    const r = (value / 100) * maxR;
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  };

  const buildPolygon = (vals: number[]) =>
    vals.map((v, i) => {
      const p = getPoint(i, v);
      return `${p.x},${p.y}`;
    }).join(' ');

  const systems = [
    { name: '铁板', color: '#f59e0b', vals: scores.tieban },
    { name: '邵子', color: '#6366f1', vals: scores.shaozi },
    { name: '皇极', color: '#22c55e', vals: scores.huangji },
  ];

  // 综合可信度
  const avgScore = systems.reduce((a, s) => a + s.vals.reduce((x, y) => x + y, 0) / 5, 0) / 3;

  return (
    <div style={{
      borderTop: `1px solid ${BORDER}`, paddingTop: 10, marginTop: 10,
    }}>
      <div style={{ fontSize: '0.78rem', color: GOLD, fontWeight: 700, marginBottom: 8, textAlign: 'center' }}>
        三系统对比雷达图
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 16 }}>
        <svg viewBox="0 0 160 150" width={160} height={150}>
          {/* 网格 */}
          {[0.2, 0.4, 0.6, 0.8, 1].map(scale => (
            <polygon
              key={scale}
              points={RADAR_DIMS.map((_, i) => {
                const p = getPoint(i, scale * 100);
                return `${p.x},${p.y}`;
              }).join(' ')}
              fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={0.5}
            />
          ))}
          {/* 轴线+标签 */}
          {RADAR_DIMS.map((dim, i) => {
            const p = getPoint(i, 100);
            const lp = getPoint(i, 118);
            return (
              <g key={dim.key}>
                <line x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="rgba(255,255,255,0.08)" strokeWidth={0.5} />
                <text x={lp.x} y={lp.y + 3} textAnchor="middle" fill={TEXT_DIM} fontSize={6.5}>{dim.label}</text>
              </g>
            );
          })}
          {/* 数据多边形 */}
          {systems.map(sys => (
            <polygon
              key={sys.name}
              points={buildPolygon(sys.vals)}
              fill={sys.color + '15'}
              stroke={sys.color}
              strokeWidth={1.2}
              strokeLinejoin="round"
            />
          ))}
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, justifyContent: 'center', fontSize: '0.68rem' }}>
          {systems.map(sys => (
            <div key={sys.name} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <div style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: sys.color }} />
              <span style={{ color: TEXT_MID }}>{sys.name}</span>
              <span style={{ color: sys.color, fontWeight: 600 }}>
                {(sys.vals.reduce((a, b) => a + b, 0) / 5).toFixed(0)}
              </span>
            </div>
          ))}
          <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 4, marginTop: 2 }}>
            <KV label="一致性" value={`${consistency.toFixed(0)}%`} color={consistency > 70 ? '#22c55e' : consistency > 40 ? GOLD : '#ef4444'} />
            <KV label="综合可信度" value={avgScore.toFixed(0)} color={GOLD} bold />
          </div>
        </div>
      </div>
    </div>
  );
});
SystemRadarChart.displayName = 'SystemRadarChart';

// ═══════════════════════════════════════════
// 条文匹配过程可视化
// ═══════════════════════════════════════════

const MatchProcessPanel = memo<{
  tieban?: TiebanResult;
  shaozi?: ShaoziResult;
  huangji?: HuangjiResult;
}>(({ tieban, shaozi, huangji }) => {
  const [open, setOpen] = useState(false);

  const steps = useMemo(() => {
    const items: { system: string; inputs: string; formula: string; candidates: string; result: string; confidence: string }[] = [];

    if (tieban) {
      const clauseIds = tieban.baguaJiaze.clauseIds;
      items.push({
        system: '铁板神数',
        inputs: `太玄数=${tieban.taixuanTotal}, 考刻=${tieban.kaoKe.keNumber}`,
        formula: `八卦加则: baseId=${tieban.baguaJiaze.baseId}`,
        candidates: `候选ID: [${clauseIds.slice(0, 6).join(', ')}]`,
        result: `匹配${tieban.clauses?.length ?? 0}条条文`,
        confidence: `平均置信: ${tieban.clauses?.length ? ((tieban.clauses.reduce((a, c) => a + c.confidence, 0) / tieban.clauses.length) * 100).toFixed(0) : '?'}%`,
      });
    }
    if (shaozi) {
      const td = shaozi.tianshuDishu;
      items.push({
        system: '邵子神数',
        inputs: `天数=${td.tianshu}, 地数=${td.dishu}, 总数=${td.total}`,
        formula: `minuteBase=${shaozi.minuteBase}, shaoziBase=${shaozi.shaoziBase}`,
        candidates: `三元命数: 天${shaozi.sanMingShu.tianmingShu}/地${shaozi.sanMingShu.dimingShu}/人${shaozi.sanMingShu.renmingShu}`,
        result: `匹配${shaozi.clauses?.length ?? 0}条条文`,
        confidence: `评分: ${shaozi.score}`,
      });
    }
    if (huangji?.matchedClauses && huangji.matchedClauses.length > 0) {
      items.push({
        system: '皇极经世',
        inputs: `本命卦=${huangji.natalGua}, 值年卦=${huangji.annualGua}, 变爻=${huangji.bianYao}`,
        formula: `卦气分=${huangji.guaEnergy}, 爻变=${huangji.bianYaoEffect > 0 ? '+' : ''}${huangji.bianYaoEffect}`,
        candidates: `候选条文: ${huangji.matchedClauses.length}条`,
        result: `最终分=${huangji.finalScore}`,
        confidence: `平均置信: ${((huangji.matchedClauses.reduce((a, c) => a + c.confidence, 0) / huangji.matchedClauses.length) * 100).toFixed(0)}%`,
      });
    }
    return items;
  }, [tieban, shaozi, huangji]);

  if (steps.length === 0) return null;

  return (
    <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 8, marginTop: 8 }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          background: 'none', border: `1px solid ${BORDER}`, borderRadius: 6,
          color: GOLD, fontSize: '0.72rem', padding: '4px 12px', cursor: 'pointer',
          fontWeight: 600, width: '100%', textAlign: 'left',
        }}
      >
        {open ? '▼' : '▶'} 条文匹配过程 {open ? '' : `(点击展开)`}
      </button>
      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          {steps.map((step, i) => (
            <div key={i} style={{
              padding: '8px 10px', borderRadius: 6,
              backgroundColor: 'rgba(255,255,255,0.02)', border: `1px solid ${BORDER}`,
            }}>
              <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 700, marginBottom: 4 }}>{step.system}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {[
                  { label: '输入参数', val: step.inputs },
                  { label: 'ID公式', val: step.formula },
                  { label: '候选', val: step.candidates },
                  { label: '结果', val: step.result },
                  { label: '置信度', val: step.confidence },
                ].map(item => (
                  <div key={item.label} style={{ display: 'flex', gap: 6, fontSize: '0.68rem' }}>
                    <span style={{ color: VIOLET, minWidth: 50, flexShrink: 0 }}>{item.label}</span>
                    <span style={{ color: TEXT_MID }}>{item.val}</span>
                  </div>
                ))}
              </div>
              {/* 匹配距离指示条 */}
              <div style={{ marginTop: 4, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.04)', overflow: 'hidden' }}>
                <div style={{
                  height: '100%', borderRadius: 2,
                  width: `${Math.min(100, parseInt(step.confidence.replace(/[^0-9]/g, '')) || 50)}%`,
                  backgroundColor: parseInt(step.confidence.replace(/[^0-9]/g, '')) > 70 ? '#22c55e' : GOLD,
                }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
MatchProcessPanel.displayName = 'MatchProcessPanel';

// ═══════════════════════════════════════════
// 铁板神数列
// ═══════════════════════════════════════════

const TiebanColumn: React.FC<{ result?: TiebanResult; kinship?: KinshipInput }> = ({ result, kinship }) => {
  if (!result) {
    return (
      <Column title="铁板神数" subtitle="暂无数据">
        <div style={{ fontSize: '0.75rem', color: TEXT_DIM, textAlign: 'center', padding: '20px 0' }}>
          未提供铁板神数计算结果
        </div>
      </Column>
    );
  }

  const clauses = result.clauses ?? [];

  return (
    <Column title="铁板神数" subtitle="六亲刻应 · 太玄数推演">
      <KV label="太玄数" value={result.taixuanTotal} color={GOLD} bold />
      <KV label="先天卦" value={result.xiantianGua} color={VIOLET} bold />
      <KV label="后天卦" value={result.houtianGua} color={VIOLET} bold />
      <KV label="变爻" value={`第${result.bianYao}爻`} />
      <KV label="先天法" value={result.xiantianMethod === 'standard' ? '标准法' : '备设法'} />
      <KV label="考刻" value={`第${result.kaoKe.keNumber}刻`} color={result.kaoKe.verified ? '#22c55e' : TEXT_MID} />
      <KV label="综合评分" value={result.score} color={GOLD} bold />

      <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
        <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 4 }}>卦象</div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          <HexagramSVG guaName={result.xiantianGua} label="先天卦" width={64} tiYong="ti" />
          <HexagramSVG guaName={result.houtianGua} bianYao={result.bianYao} label="后天卦" width={64} tiYong="yong" />
        </div>
      </div>

      <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
        <KV label="加则基数" value={result.baguaJiaze.baseId} />
        <KV label="展开条文" value={`${result.baguaJiaze.clauseIds.length}条`} />
      </div>

      <ClauseList
        title="匹配条文"
        clauses={clauses.map(c => ({
          id: c.id, text: c.clause, extra: `${c.domain} · ${c.source}`,
          domain: c.domain, confidence: c.confidence,
        }))}
      />

      <KinshipVerification kinship={kinship} clauses={clauses.map(c => ({ id: c.id, domain: c.domain, clause: c.clause }))} systemName="铁板" />
    </Column>
  );
};

// ═══════════════════════════════════════════
// 邵子神数列
// ═══════════════════════════════════════════

/** 备选条文折叠展示（Phase D1 收敛配套：六亲双命中降级条，默认折叠、点击展开） */
interface ExtraClauseItem { id: number; text: string; domain: string; source: string }
const ExtraClausesDisclosure = memo<{ items: ExtraClauseItem[]}>(
  ({ items }) => {
    const [open, setOpen] = useState(false);
    if (items.length === 0) return null;
    return (
      <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
        <button
          type="button"
          onClick={() => setOpen(v => !v)}
          style={{
            display: 'flex', alignItems: 'center', gap: 4, width: '100%',
            background: 'none', border: 'none', cursor: 'pointer', padding: 0,
            fontSize: '0.72rem', color: TEXT_MID, fontWeight: 600,
          }}
        >
          <span style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }}>▸</span>
          备选条文（{items.length}条 · 内容命中备选，非主断）
        </button>
        {open && (
          <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {items.map(it => (
              <div key={`${it.id}-${it.domain}`} style={{ fontSize: '0.72rem', color: TEXT_DIM, lineHeight: 1.5 }}>
                <span style={{ color: VIOLET, marginRight: 4 }}>#{it.id}</span>
                {it.text}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
);
ExtraClausesDisclosure.displayName = 'ExtraClausesDisclosure';

const ShaoziColumn: React.FC<{ result?: ShaoziResult; kinship?: KinshipInput }> = ({ result, kinship }) => {
  if (!result) {
    return (
      <Column title="邵子神数" subtitle="暂无数据">
        <div style={{ fontSize: '0.75rem', color: TEXT_DIM, textAlign: 'center', padding: '20px 0' }}>
          未提供邵子神数计算结果
        </div>
      </Column>
    );
  }

  const clauses = result.clauses ?? [];
  const td = result.tianshuDishu;
  const sm = result.sanMingShu;
  const gua = result.xiantianMingGua;

  return (
    <Column title="邵子神数" subtitle="数理象 · 河洛理数">
      <KV label="天数" value={td.tianshu} color={GOLD} bold />
      <KV label="地数" value={td.dishu} color={VIOLET} bold />
      <KV label="总数" value={td.total} />
      <KV label="先天卦" value={`${gua.upper}${gua.lower}`} color={VIOLET} bold />
      <KV label="天命数" value={sm.tianmingShu} color={GOLD} />
      <KV label="地命数" value={sm.dimingShu} color={VIOLET} />
      <KV label="人命数" value={sm.renmingShu} />
      <KV label="刻分基数" value={result.minuteBase} />
      <KV label="邵子基数" value={result.shaoziBase} />

      <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
        <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 4 }}>元会运世</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 12px', fontSize: '0.75rem' }}>
          <KV label="元" value={result.yuanHuiYunShi.yuan} />
          <KV label="会" value={result.yuanHuiYunShi.hui} />
          <KV label="运" value={result.yuanHuiYunShi.yun} />
          <KV label="世" value={result.yuanHuiYunShi.shi} />
        </div>
      </div>

      <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
        <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 4 }}>卦象</div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          <HexagramSVG guaName={`${gua.upper}${gua.lower}`} label="先天命卦" width={64} tiYong="ti" />
          {result.houtianMingGua && (
            <HexagramSVG guaName={`${result.houtianMingGua.upper}${result.houtianMingGua.lower}`} bianYao={result.houtianMingGua.dongYao} label="后天命卦" width={64} tiYong="yong" />
          )}
        </div>
      </div>

      <KV label="综合评分" value={result.score} color={GOLD} bold />

      {result.kaoKe && (
        <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
          <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 4 }}>考刻校准</div>
          <KV
            label="考得时辰"
            value={`${result.kaoKe.bestHourGan}${result.kaoKe.bestHourZhi}时·第${result.kaoKe.bestKe + 1}刻（命中${result.kaoKe.hitCount}事）`}
            color={result.kaoKe.currentRank === 1 ? GOLD : undefined}
            bold={result.kaoKe.currentRank === 1}
          />
          <KV label="当前输入排名" value={`第 ${result.kaoKe.currentRank} / ${result.kaoKe.total}`} />
        </div>
      )}

      <ClauseList
        title="匹配条文"
        clauses={clauses.map(c => ({
          id: c.id, text: c.clause,
          extra: `${c.category}${c.subcategory ? `·${c.subcategory}` : ''}`,
          domain: c.category,
        }))}
      />

      {/* Phase D1 收敛：六亲双命中时内容命中条降入 extraClause 备选，默认折叠、点击展开 */}
      {(() => {
        const extras = (result.clauses ?? []).filter(c => c.extraClause);
        if (extras.length === 0) return null;
        return (
          <ExtraClausesDisclosure
            items={extras.map(c => ({
              id: c.extraClause!.id,
              text: c.extraClause!.clause,
              domain: c.category,
              source: c.extraClause!.source ?? '',
            }))}
          />
        );
      })()}

      <KinshipVerification kinship={kinship} clauses={clauses.map(c => ({ id: c.id, domain: c.category, clause: c.clause }))} systemName="邵子" />
    </Column>
  );
};

// ═══════════════════════════════════════════
// 皇极经世列
// ═══════════════════════════════════════════

const HuangjiColumn: React.FC<{ result?: HuangjiResult }> = ({ result }) => {
  if (!result) {
    return (
      <Column title="皇极经世" subtitle="暂无数据">
        <div style={{ fontSize: '0.75rem', color: TEXT_DIM, textAlign: 'center', padding: '20px 0' }}>
          未提供皇极经世计算结果
        </div>
      </Column>
    );
  }

  const tiyong = result.fullTiyong ?? result.tiyong;
  const monthlyMonths = result.monthlyCalendar?.months;
  const dayunSystem = result.dayunSystem;

  return (
    <Column title="皇极经世" subtitle="元会运世 · 值年卦体系">
      <KV label="本命卦" value={result.natalGua} color={GOLD} bold />
      <KV label="值年卦" value={result.annualGua} color={VIOLET} bold />
      <KV label="卦序" value={result.guaSequence} />
      <KV label="上卦" value={result.upperTrigram} />
      <KV label="下卦" value={result.lowerTrigram} />
      <KV label="变爻" value={`第${result.bianYao}爻`} />

      <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
        <KV label="卦气分" value={result.guaEnergy} color={GOLD} />
        <KV label="爻变修正" value={result.bianYaoEffect > 0 ? `+${result.bianYaoEffect}` : String(result.bianYaoEffect)} color={result.bianYaoEffect >= 0 ? '#22c55e' : '#ef4444'} />
        <KV label="最终分" value={result.finalScore} color={GOLD} bold />
        {result.score !== undefined && <KV label="综合评分" value={result.score} color={GOLD} bold />}
      </div>

      {tiyong && (
        <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
          <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 4 }}>体用分析</div>
          <div style={{ fontSize: '0.75rem', color: TEXT_MID }}>
            体 <b style={{ color: TEXT_BRIGHT }}>{tiyong.tiGua}</b>({tiyong.tiElement})
            {' '}→ <b style={{
              color: tiyong.relation === '生' ? '#22c55e' : tiyong.relation === '克' ? '#ef4444' : GOLD
            }}>{tiyong.relation}</b> →{' '}
            用 <b style={{ color: TEXT_BRIGHT }}>{tiyong.yongGua}</b>({tiyong.yongElement})
          </div>
          <div style={{ fontSize: '0.68rem', color: TEXT_DIM, marginTop: 2 }}>{tiyong.analysis?.summary?.slice(0, 50)}…</div>
          <KV label="体用评分" value={tiyong.score} color={tiyong.score >= 60 ? '#22c55e' : tiyong.score >= 40 ? GOLD : '#ef4444'} />
          {result.fullTiyong && (
            <div style={{ fontSize: '0.72rem', color: TEXT_DIM, marginTop: 4 }}>
              互卦: {result.fullTiyong.huGua}({result.fullTiyong.huRelation}) · 变卦: {result.fullTiyong.bianGua}({result.fullTiyong.bianRelation})
              <br />
              综合: <b style={{ color: levelColorForFortune(result.fullTiyong.overallFortune) }}>{result.fullTiyong.overallFortune}</b>
            </div>
          )}
        </div>
      )}

      {dayunSystem && (
        <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
          <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 4 }}>
            大限卦 ({dayunSystem.totalDayun}步 · 均分{dayunSystem.averageScore})
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
            {dayunSystem.dayunHexagrams.slice(0, 8).map((dx, i) => (
              <span key={i} style={{
                padding: '1px 6px', borderRadius: 4, fontSize: '0.65rem',
                backgroundColor: 'rgba(99,102,241,0.06)', border: `1px solid rgba(99,102,241,0.12)`,
                color: dx.score >= 60 ? '#22c55e' : dx.score >= 40 ? TEXT_MID : '#ef4444',
              }}>
                {dx.hexagram}({dx.startAge}-{dx.endAge})
              </span>
            ))}
          </div>
        </div>
      )}

      {monthlyMonths && monthlyMonths.length > 0 && (
        <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
          <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 4 }}>
            月卦({monthlyMonths.length}个)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
            {monthlyMonths.map((m: MonthlyHexagram, i: number) => (
              <span key={i} style={{
                padding: '1px 5px', borderRadius: 3, fontSize: '0.62rem',
                backgroundColor: 'rgba(255,255,255,0.02)', color: TEXT_DIM,
              }}>
                {m.monthName}:{m.hexagram}
              </span>
            ))}
          </div>
        </div>
      )}

      <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
        <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 4 }}>卦象</div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          <HexagramSVG guaName={result.natalGua} bianYao={result.bianYao} label="本命卦" width={64} tiYong="ti" />
          <HexagramSVG guaName={result.annualGua} label="值年卦" width={64} tiYong="yong" />
        </div>
      </div>

      <HexagramEvolutionChain result={result} />

      {result.matchedClauses && result.matchedClauses.length > 0 && (
        <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
          <ClauseList
            title="皇极天书条文"
            clauses={result.matchedClauses.map((c: HuangjiClauseMatch) => ({
              id: c.clauseId,
              text: c.clauseText,
              extra: `${c.guaSource} · 置信${(c.confidence * 100).toFixed(0)}%`,
              confidence: c.confidence,
            }))}
          />
          {result.matchedClauses.slice(0, 3).map((c: HuangjiClauseMatch, i: number) => (
            <div key={i} style={{
              fontSize: '0.68rem', color: TEXT_DIM, padding: '2px 8px', marginTop: 2,
              borderLeft: `2px solid ${GOLD}22`,
            }}>
              {c.contextReading}
            </div>
          ))}
        </div>
      )}

      {result.yearlyScores && result.yearlyScores.length > 0 && (
        <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 6, marginTop: 2 }}>
          <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 4 }}>逐年运势</div>
          <div style={{ display: 'flex', gap: 2, overflowX: 'auto' }}>
            {result.yearlyScores.slice(0, 10).map((ys: HuangjiYearScore, i: number) => (
              <div key={i} style={{ textAlign: 'center', minWidth: 32 }}>
                <div style={{
                  height: Math.max(4, (ys.finalScore / 100) * 30),
                  width: 16, margin: '0 auto', borderRadius: 2,
                  backgroundColor: ys.finalScore >= 60 ? '#22c55e55' : ys.finalScore >= 40 ? `${GOLD}55` : '#ef444455',
                }} />
                <div style={{ fontSize: '0.55rem', color: TEXT_DIM }}>{ys.year}</div>
                <div style={{ fontSize: '0.58rem', color: TEXT_MID }}>{ys.finalScore}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Column>
  );
};

function levelColorForFortune(fortune: string): string {
  if (['大吉', '吉'].includes(fortune)) return '#22c55e';
  if (fortune === '平') return GOLD;
  return '#ef4444';
}

// ═══════════════════════════════════════════
// 主组件
// ═══════════════════════════════════════════

const NumerologySection: React.FC<NumerologySectionProps> = ({ tiebanResult, shaoziResult, huangjiResult, kinship }) => {
  const allComplete = useMemo(() => !!(tiebanResult && shaoziResult && huangjiResult), [tiebanResult, shaoziResult, huangjiResult]);

  return (
    <section style={{
      backgroundColor: SECTION_BG, border: `1px solid ${BORDER}`,
      borderRadius: 14, padding: '20px 24px',
      backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
    }}>
      {/* Section 标题 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <span style={{ fontSize: '1.1rem', fontWeight: 700, color: GOLD, fontFamily: 'var(--font-serif)' }}>§3</span>
        <h2 style={{ fontSize: '1rem', fontWeight: 600, color: TEXT_BRIGHT, margin: 0 }}>铁板 · 邵子 · 皇极 三数合参</h2>
      </div>

      {/* 三栏并排 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 14,
        alignItems: 'start',
      }}>
        <TiebanColumn result={tiebanResult} kinship={kinship} />
        <ShaoziColumn result={shaoziResult} kinship={kinship} />
        <HuangjiColumn result={huangjiResult} />
      </div>

      {/* 三系统对比雷达图 */}
      <SystemRadarChart tieban={tiebanResult} shaozi={shaoziResult} huangji={huangjiResult} />

      {/* 条文匹配过程可视化 */}
      <MatchProcessPanel tieban={tiebanResult} shaozi={shaoziResult} huangji={huangjiResult} />

      {/* 底部交叉提示 */}
      <div style={{
        marginTop: 14, padding: '8px 14px', borderRadius: 8,
        backgroundColor: 'rgba(99,102,241,0.04)', border: `1px solid rgba(99,102,241,0.1)`,
        fontSize: '0.72rem', color: TEXT_DIM,
      }}>
        三数合参：铁板偏六亲刻应，邵子偏数理象，皇极偏天道大运。三系统互为表里，共参人生定数与变数。
        {allComplete && (
          <span style={{ marginLeft: 8, color: GOLD }}>
            三系统均已完成计算 ✓
          </span>
        )}
      </div>
    </section>
  );
};

export default NumerologySection;
