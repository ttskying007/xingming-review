/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * §1 八字排盘与分析 — 报告Section组件
 *
 * 包含：四柱排盘表格 / 核心分析区 / 五行力量+雷达图 / 人生八维度卡片
 */

import React, { useMemo } from 'react';
import type { BaziChart } from '../../../engine/bazi/bazi_engine.ts';
import { WUXING_COLORS } from '../../../constants/colors.ts';
import { SHENSHA_CATEGORY_BY_NAME } from '../../../engine/bazi/shensha_lib.ts';
import type { BaziScoring } from '../../../engine/bazi/bazi_scoring.ts';
import type { ComprehensiveBaziReport, DimensionAnalysis } from '../../../engine/bazi/bazi_comprehensive_report.ts';
import type { DayunDetail } from '../../../engine/bazi/bazi_dayun_detail.ts';
import type { Wangshuai4D } from '../../../engine/bazi/bazi_wangshuai_4d.ts';
import type { BingYaoResult } from '../../../engine/bazi/bazi_bingyao.ts';
import type { HezhangResult, HezhangCategory } from '../../../engine/bazi/bazi_readings.ts';
import type { NumingAnalysis } from '../../../engine/bazi/bazi_numing.ts';
import type { HourSensitivityResult } from '../../../engine/bazi/bazi_hour_sensitivity.ts';

// ═══════════════════════════════════════════
// Props
// ═══════════════════════════════════════════

export interface BaziSectionProps {
  bazi: BaziChart;
  baziScoring: BaziScoring;
  comprehensiveReport?: ComprehensiveBaziReport;
  dayunDetails?: DayunDetail[];
  numingResult?: NumingAnalysis | null;
  hourSensitivity?: HourSensitivityResult | null;
}

// ═══════════════════════════════════════════
// 样式常量
// ═══════════════════════════════════════════

const SECTION_BG = 'rgba(7, 11, 26, 0.6)';
const CARD_BG = 'rgba(255,255,255,0.02)';
const BORDER = 'rgba(217, 119, 6, 0.15)';
const GOLD = '#d97706';
const VIOLET = '#6366f1';
const TEXT_DIM = 'rgba(248,250,252,0.55)';
const TEXT_MID = 'rgba(248,250,252,0.75)';
const TEXT_BRIGHT = '#f8fafc';

const ELEMENT_COLORS: Record<string, string> = WUXING_COLORS;

// ═══════════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════════

function stars(score: number): string {
  const count = Math.max(1, Math.min(5, Math.round(score / 20)));
  return '★'.repeat(count) + '☆'.repeat(5 - count);
}

function levelColor(level: string): string {
  if (['优秀', '大吉', '吉', '偏旺'].includes(level)) return '#22c55e';
  if (['良好', '小吉', '平', '中和'].includes(level)) return GOLD;
  if (['一般', '初凶后吉', '带疾', '偏弱'].includes(level)) return '#f59e0b';
  return '#ef4444';
}

function hezhangIcon(cat: HezhangCategory): string {
  const map: Record<HezhangCategory, string> = {
    '富': '💰', '贵': '👑', '贫': '💸', '贱': '⬇️',
    '吉': '✅', '凶': '❌', '寿': '🐢', '夭': '⏳',
  };
  return map[cat] ?? '·';
}

// ═══════════════════════════════════════════
// 四柱排盘美化样式常量
// ═══════════════════════════════════════════

/** 纳音五行 → 单元格底色 */
const NAYIN_BG: Record<string, string> = {
  '金': 'rgba(234, 179, 8, 0.12)', '木': 'rgba(34, 197, 94, 0.12)',
  '水': 'rgba(59, 130, 246, 0.12)', '火': 'rgba(239, 68, 68, 0.12)',
  '土': 'rgba(217, 119, 6, 0.12)',
};

/** 十神分类 */
const ZHENG_SHEN = new Set(['正官', '正财', '正印', '食神', '比肩']);
const PIAN_SHEN = new Set(['七杀', '偏财', '偏印', '伤官', '劫财']);

/**
 * 神煞吉凶分类（B1004：改为以**计分库为准**的单一来源，B640）
 *
 * 由来（显示缺口审计）：本节原先用**简称**名单 + `Set.has(name)` **精确匹配**，
 * 而引擎产出的神煞名为**全名**（如「天乙贵人」「太极贵人」）⇒ 实测只有 8/64 吉神、
 * 10/135 凶煞能被命中，**其余约 93% 神煞在报告中一律渲染为灰色**（吉凶配色失效）。
 * 现优先取 `SHENSHA_CATEGORY_BY_NAME`（与面板/图谱同源）；下列本地名单仅作
 * 计分库未收录名称的**前缀兜底**（保留原简称语义，避免历史名称回落为灰）。
 */
const JI_SHEN = new Set(['天乙', '文昌', '禄神', '驿马', '天德', '月德', '将星', '金舆', '国印', '太极', '福星', '贵人']);
const XIONG_SHA = new Set(['羊刃', '劫煞', '亡神', '空亡', '灾煞', '元辰', '孤辰', '寡宿', '丧门', '吊客', '白虎', '天狗']);

/** 本地名单兜底匹配：精确优先，其次前缀（覆盖「天乙贵人」对「天乙」等简称名单） */
function matchesLocal(set: Set<string>, name: string): boolean {
  if (set.has(name)) return true;
  for (const s of set) {
    if (name.startsWith(s) || s.startsWith(name)) return true;
  }
  return false;
}

/** 神煞吉凶三分类：lib 单一来源优先，本地名单兜底（导出供守门测试，见 B1004） */
export function shenshaPolarity(name: string): 'ji' | 'xiong' | 'neutral' {
  const cat = SHENSHA_CATEGORY_BY_NAME[name];
  if (cat === 'ji') return 'ji';
  if (cat === 'xiong') return 'xiong';
  if (cat === 'neutral' || cat === 'marriage' || cat === 'children') return 'neutral';
  if (matchesLocal(JI_SHEN, name)) return 'ji';
  if (matchesLocal(XIONG_SHA, name)) return 'xiong';
  return 'neutral';
}

/** 十神pill样式 */
function tenDeityStyle(name: string | undefined, isDayMaster: boolean): React.CSSProperties {
  if (isDayMaster || name === '日主') {
    return { display: 'inline-block', padding: '1px 8px', borderRadius: 4, fontSize: '0.72rem', fontWeight: 700, background: 'rgba(217,119,6,0.18)', color: '#d97706', border: '1px solid rgba(217,119,6,0.3)' };
  }
  if (name && ZHENG_SHEN.has(name)) {
    return { display: 'inline-block', padding: '1px 8px', borderRadius: 4, fontSize: '0.72rem', background: 'rgba(52,211,153,0.12)', color: '#34d399', border: '1px solid rgba(52,211,153,0.2)' };
  }
  if (name && PIAN_SHEN.has(name)) {
    return { display: 'inline-block', padding: '1px 8px', borderRadius: 4, fontSize: '0.72rem', background: 'rgba(96,165,250,0.12)', color: '#60a5fa', border: '1px solid rgba(96,165,250,0.2)' };
  }
  return { display: 'inline-block', padding: '1px 8px', borderRadius: 4, fontSize: '0.72rem', background: 'rgba(255,255,255,0.05)', color: TEXT_MID, border: '1px solid rgba(255,255,255,0.08)' };
}

/** 神煞pill样式 */
function shenshaStyle(name: string): React.CSSProperties {
  const base: React.CSSProperties = { display: 'inline-block', padding: '1px 6px', borderRadius: 999, fontSize: '0.62rem', marginRight: 3, marginBottom: 2 };
  const pol = shenshaPolarity(name);
  if (pol === 'ji') return { ...base, background: 'rgba(34,197,94,0.15)', color: '#86efac', border: '1px solid rgba(34,197,94,0.2)' };
  if (pol === 'xiong') return { ...base, background: 'rgba(239,68,68,0.15)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.2)' };
  return { ...base, background: 'rgba(148,163,184,0.1)', color: '#94a3b8', border: '1px solid rgba(148,163,184,0.15)' };
}

/** 十二长生颜色 */
function changshengColor(name: string | undefined): string {
  if (!name) return TEXT_MID;
  if (['长生', '临官', '帝旺'].includes(name)) return '#34d399';
  if (['沐浴', '冠带'].includes(name)) return '#60a5fa';
  if (['衰', '病'].includes(name)) return '#fbbf24';
  if (['死', '墓', '绝'].includes(name)) return '#f87171';
  if (['胎', '养'].includes(name)) return '#a78bfa';
  return TEXT_MID;
}

// ═══════════════════════════════════════════
// 1.1 四柱排盘表格
// ═══════════════════════════════════════════

const PillarTable: React.FC<{ bazi: BaziChart }> = ({ bazi }) => {
  const pillars: { label: string; data: import('../../../engine/bazi/bazi_engine.ts').PillarData; isDayPillar?: boolean }[] = [
    { label: '年柱', data: bazi.year },
    { label: '月柱', data: bazi.month },
    { label: '日柱', data: bazi.day, isDayPillar: true },
    { label: '时柱', data: bazi.hour },
  ];

  const cellBase: React.CSSProperties = {
    padding: '7px 8px', textAlign: 'center', fontSize: '0.82rem',
    borderBottom: `1px solid ${BORDER}`,
  };
  const labelStyle: React.CSSProperties = {
    ...cellBase, color: TEXT_DIM, fontSize: '0.72rem', fontWeight: 600,
    letterSpacing: '0.04em', whiteSpace: 'nowrap', width: 48,
    background: 'rgba(255,255,255,0.015)',
  };
  const headerStyle: React.CSSProperties = {
    ...cellBase, color: GOLD, fontWeight: 700, fontSize: '0.78rem',
    letterSpacing: '0.06em', background: 'rgba(217,119,6,0.06)',
  };

  /** 纳音五行底色 */
  const nayinBg = (nayin: string | undefined): React.CSSProperties => {
    if (!nayin) return {};
    const el = nayin.slice(-1);
    return NAYIN_BG[el] ? { background: NAYIN_BG[el] } : {};
  };

  return (
    <div style={{ overflowX: 'auto', borderRadius: 8, border: `1px solid ${BORDER}` }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 440 }}>
        <thead>
          <tr>
            <th style={{ ...headerStyle, background: 'transparent' }}></th>
            {pillars.map(p => <th key={p.label} style={headerStyle}>{p.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {/* 纳音 — 底色区分五行 */}
          <tr>
            <td style={labelStyle}>纳音</td>
            {pillars.map(p => (
              <td key={p.label} style={{ ...cellBase, color: ELEMENT_COLORS[p.data.nayin?.slice(-1)] ?? TEXT_MID, fontWeight: 500, fontSize: '0.78rem', ...nayinBg(p.data.nayin) }}>
                {p.data.nayin ?? '-'}
              </td>
            ))}
          </tr>
          {/* 天干 — 日主金色高亮 */}
          <tr>
            <td style={labelStyle}>天干</td>
            {pillars.map(p => (
              <td key={p.label} style={{
                ...cellBase,
                color: p.isDayPillar ? '#d97706' : (ELEMENT_COLORS[p.data.elementGan] ?? TEXT_BRIGHT),
                fontWeight: p.isDayPillar ? 800 : 700,
                fontSize: p.isDayPillar ? '1.15rem' : '1.05rem',
                textShadow: p.isDayPillar ? '0 0 8px rgba(217,119,6,0.35)' : undefined,
              }}>
                {p.data.gan}{p.isDayPillar && <span style={{ fontSize: '0.55rem', color: '#d97706', marginLeft: 2, verticalAlign: 'super' }}>★</span>}
              </td>
            ))}
          </tr>
          {/* 十神 — 彩色pill */}
          <tr>
            <td style={labelStyle}>十神</td>
            {pillars.map(p => (
              <td key={p.label} style={{ ...cellBase, padding: '5px 6px' }}>
                <span style={tenDeityStyle(p.data.tenDeityGan, !!p.isDayPillar)}>
                  {p.data.tenDeityGan ?? '-'}
                </span>
              </td>
            ))}
          </tr>
          {/* 地支 */}
          <tr>
            <td style={labelStyle}>地支</td>
            {pillars.map(p => (
              <td key={p.label} style={{ ...cellBase, color: ELEMENT_COLORS[p.data.elementZhi] ?? TEXT_BRIGHT, fontWeight: 700, fontSize: '1.05rem' }}>
                {p.data.zhi}
              </td>
            ))}
          </tr>
          {/* 藏干 — 本气粗体/中气正常/余气浅色，· 分隔 */}
          <tr>
            <td style={labelStyle}>藏干</td>
            {pillars.map(p => (
              <td key={p.label} style={{ ...cellBase, padding: '5px 6px' }}>
                {p.data.tenDeityZhiHidden && p.data.tenDeityZhiHidden.length > 0
                  ? p.data.tenDeityZhiHidden.map((g, i) => (
                      <span key={i}>
                        {i > 0 && <span style={{ color: TEXT_DIM, margin: '0 2px' }}>·</span>}
                        <span style={{
                          color: ELEMENT_COLORS[g] ?? TEXT_MID,
                          fontWeight: i === 0 ? 700 : 400,
                          fontStyle: i >= 2 ? 'italic' : 'normal',
                          opacity: i === 0 ? 1 : i === 1 ? 0.75 : 0.5,
                          fontSize: '0.78rem',
                        }}>
                          {g}
                        </span>
                      </span>
                    ))
                  : <span style={{ color: TEXT_DIM }}>-</span>
                }
              </td>
            ))}
          </tr>
          {/* 神煞 — 圆角pill, 吉=绿 凶=红 中性=灰 */}
          <tr>
            <td style={labelStyle}>神煞</td>
            {pillars.map(p => (
              <td key={p.label} style={{ ...cellBase, padding: '5px 4px' }}>
                {p.data.shensha && p.data.shensha.length > 0
                  ? p.data.shensha.map((s, i) => (
                      <span key={i} style={shenshaStyle(s)}>{s}</span>
                    ))
                  : <span style={{ color: TEXT_DIM, fontSize: '0.72rem' }}>-</span>
                }
              </td>
            ))}
          </tr>
          {/* 十二长生 — 颜色编码 */}
          <tr>
            <td style={labelStyle}>长生</td>
            {pillars.map(p => (
              <td key={p.label} style={{ ...cellBase, color: changshengColor(p.data.twelveChangsheng), fontSize: '0.78rem', fontWeight: 500 }}>
                {p.data.twelveChangsheng ?? '-'}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
};

// ═══════════════════════════════════════════
// 1.2 核心分析区
// ═══════════════════════════════════════════

const CoreAnalysis: React.FC<{ scoring: BaziScoring }> = ({ scoring }) => {
  const ws4d = scoring.wangshuai4D;
  const cardStyle: React.CSSProperties = {
    backgroundColor: CARD_BG, border: `1px solid ${BORDER}`,
    borderRadius: 10, padding: '12px 16px',
  };
  const labelStyle: React.CSSProperties = { color: GOLD, fontSize: '0.72rem', fontWeight: 600, marginBottom: 4, letterSpacing: '0.05em' };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
      {/* 旺衰四维 */}
      {ws4d && (
        <div style={cardStyle}>
          <div style={labelStyle}>▸ 旺衰四维</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px', fontSize: '0.8rem' }}>
            <span style={{ color: TEXT_DIM }}>得令</span>
            <span>{ws4d.deling.score} <span style={{ color: TEXT_DIM, fontSize: '0.7rem' }}>{ws4d.deling.detail.slice(0, 20)}</span></span>
            <span style={{ color: TEXT_DIM }}>得地</span><span>{ws4d.dedi.score}</span>
            <span style={{ color: TEXT_DIM }}>得生</span><span>{ws4d.desheng.score}</span>
            <span style={{ color: TEXT_DIM }}>得助</span><span>{ws4d.dezhu.score}</span>
          </div>
          <div style={{ marginTop: 8, fontSize: '0.82rem', fontWeight: 600, color: levelColor(ws4d.level) }}>
            总 {ws4d.total} → {ws4d.level}
            {ws4d.isFollowPattern && <span style={{ marginLeft: 8, color: VIOLET }}>从格: {ws4d.followPatternType}</span>}
          </div>
        </div>
      )}

      {/* 格局 */}
      <div style={cardStyle}>
        <div style={labelStyle}>▸ 格局</div>
        <div style={{ fontSize: '0.88rem', fontWeight: 600, color: TEXT_BRIGHT }}>{scoring.geJuName || '未定格局'}</div>
        <div style={{ fontSize: '0.75rem', color: TEXT_DIM, marginTop: 2 }}>格局评分: {scoring.geJuScore}</div>
      </div>

      {/* 用神/喜神/忌神 */}
      <div style={cardStyle}>
        <div style={labelStyle}>▸ 用神 · 喜忌</div>
        <div style={{ display: 'flex', gap: 16, fontSize: '0.82rem' }}>
          <span>用: <b style={{ color: '#22c55e' }}>{scoring.xiElements?.join(' ') ?? '-'}</b></span>
          <span>喜: <b style={{ color: GOLD }}>{scoring.xiElements?.join(' ') ?? '-'}</b></span>
          <span>忌: <b style={{ color: '#ef4444' }}>{scoring.jiElements?.join(' ') ?? '-'}</b></span>
        </div>
        <div style={{ fontSize: '0.72rem', color: TEXT_DIM, marginTop: 4 }}>
          五维总分 {scoring.pillarSum} | 旺衰分 {scoring.wangshuaiScore?.toFixed(1)} | 神煞 {scoring.shenshaScore > 0 ? '+' : ''}{scoring.shenshaScore}
        </div>
      </div>

      {/* 何知章八条 */}
      {scoring.hezhangResults && scoring.hezhangResults.length > 0 && (
        <div style={cardStyle}>
          <div style={labelStyle}>▸ 何知章八条</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {scoring.hezhangResults.map((h: HezhangResult) => (
              <span key={h.name} style={{
                padding: '2px 8px', borderRadius: 6, fontSize: '0.72rem',
                backgroundColor: h.matched ? 'rgba(34,197,94,0.12)' : 'rgba(255,255,255,0.04)',
                border: `1px solid ${h.matched ? 'rgba(34,197,94,0.3)' : BORDER}`,
                color: h.matched ? '#22c55e' : TEXT_DIM,
              }}>
                {hezhangIcon(h.name)} {h.name} {h.matched ? `${h.confidence}%` : '—'}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 病药分析 */}
      {scoring.bingYaoResult && (
        <div style={cardStyle}>
          <div style={labelStyle}>▸ 病药分析</div>
          <div style={{ fontSize: '0.8rem', color: TEXT_MID }}>
            <span>病: <b style={{ color: '#ef4444' }}>{scoring.bingYaoResult.bing.element}</b>({scoring.bingYaoResult.bing.location})</span>
            <span style={{ margin: '0 8px' }}>→</span>
            <span>药: <b style={{ color: '#22c55e' }}>{scoring.bingYaoResult.yao.element}</b>({scoring.bingYaoResult.yao.location})</span>
            <span style={{ marginLeft: 8, color: scoring.bingYaoResult.hasYao ? '#22c55e' : '#ef4444' }}>
              {scoring.bingYaoResult.hasYao ? '有药' : '无药'}
            </span>
          </div>
          <div style={{ fontSize: '0.72rem', color: TEXT_DIM, marginTop: 4 }}>{scoring.bingYaoResult.analysis.slice(0, 80)}…</div>
        </div>
      )}
    </div>
  );
};

// ═══════════════════════════════════════════
// 1.3 五行力量柱状图 (内联SVG)
// ═══════════════════════════════════════════

const WuxingBarChart: React.FC<{ scoring: BaziScoring; comprehensiveReport?: ComprehensiveBaziReport; bazi: BaziChart }> = ({ scoring, comprehensiveReport, bazi }) => {
  const elements = ['金', '木', '水', '火', '土'];

  // 优先使用 comprehensiveReport 中已有的五行力量数据
  const reportStrengths = comprehensiveReport?.yongshenAnalysis?.wuxing?.elementStrengths;

  let elScores: number[];
  if (reportStrengths && elements.every(el => typeof reportStrengths[el] === 'number')) {
    // 使用报告中的精确五行力量
    elScores = elements.map(el => reportStrengths[el] ?? 0);
  } else {
    // 回退：从四柱天干地支直接计算五行力量
    const ELEMENT_LOOKUP: Record<string, string> = {
      '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
      '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
      '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土',
      '巳': '火', '午': '火', '未': '土', '申': '金', '酉': '金',
      '戌': '土', '亥': '水',
    };
    const strengths: Record<string, number> = { '金': 0, '木': 0, '水': 0, '火': 0, '土': 0 };
    const stems = [bazi.year.gan, bazi.month.gan, bazi.day.gan, bazi.hour.gan];
    for (const s of stems) {
      const el = ELEMENT_LOOKUP[s];
      if (el && strengths[el] !== undefined) strengths[el] += 10;
    }
    const branches = [bazi.year.zhi, bazi.month.zhi, bazi.day.zhi, bazi.hour.zhi];
    const CANG: Record<string, string[]> = {
      '子': ['癸'], '丑': ['己','癸','辛'], '寅': ['甲','丙','戊'], '卯': ['乙'],
      '辰': ['戊','乙','癸'], '巳': ['丙','庚','戊'], '午': ['丁','己'], '未': ['己','乙','丁'],
      '申': ['庚','壬','戊'], '酉': ['辛'], '戌': ['戊','辛','丁'], '亥': ['壬','甲'],
    };
    for (let i = 0; i < branches.length; i++) {
      const cangs = CANG[branches[i]] || [];
      const weights = cangs.length === 1 ? [8] : cangs.length === 2 ? [6, 3] : [5, 2, 1];
      for (let j = 0; j < cangs.length; j++) {
        const el = ELEMENT_LOOKUP[cangs[j]];
        if (el && strengths[el] !== undefined) strengths[el] += weights[j] || 1;
      }
    }
    elScores = elements.map(el => strengths[el] ?? 0);
  }
  const maxEl = Math.max(...elScores, 1);

  return (
    <div style={{ padding: '8px 0' }}>
      <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 8, letterSpacing: '0.05em' }}>▸ 五行力量</div>
      <svg viewBox="0 0 200 120" style={{ width: '100%', maxHeight: 140 }}>
        {elements.map((el, i) => {
          const h = (elScores[i] / maxEl) * 80;
          const x = 20 + i * 38;
          const color = ELEMENT_COLORS[el] ?? GOLD;
          return (
            <g key={el}>
              <rect x={x} y={95 - h} width={24} height={h} rx={4} fill={color} opacity={0.7} />
              <text x={x + 12} y={108} textAnchor="middle" fill={TEXT_DIM} fontSize="9">{el}</text>
              <text x={x + 12} y={90 - h} textAnchor="middle" fill={color} fontSize="8" fontWeight={600}>{elScores[i]}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

// ═══════════════════════════════════════════
// 1.3 八维雷达图 (内联SVG)
// ═══════════════════════════════════════════

const LIFE_DIM_KEYS = ['family', 'character', 'education', 'work', 'career', 'marriage', 'wealth', 'health'] as const;
type LifeDimKey = typeof LIFE_DIM_KEYS[number];

const RadarChart: React.FC<{ report?: ComprehensiveBaziReport }> = ({ report }) => {
  const dims: { key: LifeDimKey; label: string }[] = [
    { key: 'family', label: '家庭' },
    { key: 'character', label: '性格' },
    { key: 'education', label: '学业' },
    { key: 'work', label: '工作' },
    { key: 'career', label: '事业' },
    { key: 'marriage', label: '姻缘' },
    { key: 'wealth', label: '财富' },
    { key: 'health', label: '健康' },
  ];

  const cx = 100, cy = 100, r = 70;
  const n = dims.length;
  const angleStep = (2 * Math.PI) / n;

  const getScores = (): number[] => {
    if (!report?.lifeAnalysis) return dims.map(() => 50);
    const la: Record<LifeDimKey, DimensionAnalysis> = report.lifeAnalysis as Record<LifeDimKey, DimensionAnalysis>;
    return dims.map(d => {
      const v = la[d.key];
      return v?.score ?? 50;
    });
  };

  const scores = getScores();

  const polygonPoints = scores.map((s, i) => {
    const angle = -Math.PI / 2 + i * angleStep;
    const radius = (s / 100) * r;
    return `${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`;
  }).join(' ');

  const gridLevels = [0.25, 0.5, 0.75, 1.0];

  return (
    <div style={{ padding: '8px 0' }}>
      <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 8, letterSpacing: '0.05em' }}>▸ 八维雷达</div>
      <svg viewBox="0 0 200 210" style={{ width: '100%', maxHeight: 200 }}>
        {/* 网格 */}
        {gridLevels.map(lv => {
          const pts = dims.map((_, i) => {
            const angle = -Math.PI / 2 + i * angleStep;
            const rr = lv * r;
            return `${cx + rr * Math.cos(angle)},${cy + rr * Math.sin(angle)}`;
          }).join(' ');
          return <polygon key={lv} points={pts} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={0.5} />;
        })}
        {/* 轴线 */}
        {dims.map((_, i) => {
          const angle = -Math.PI / 2 + i * angleStep;
          return <line key={i} x1={cx} y1={cy} x2={cx + r * Math.cos(angle)} y2={cy + r * Math.sin(angle)} stroke="rgba(255,255,255,0.08)" strokeWidth={0.5} />;
        })}
        {/* 数据多边形 */}
        <polygon points={polygonPoints} fill={`${VIOLET}22`} stroke={VIOLET} strokeWidth={1.5} />
        {/* 数据点 */}
        {scores.map((s, i) => {
          const angle = -Math.PI / 2 + i * angleStep;
          const radius = (s / 100) * r;
          return <circle key={i} cx={cx + radius * Math.cos(angle)} cy={cy + radius * Math.sin(angle)} r={2.5} fill={VIOLET} />;
        })}
        {/* 标签 */}
        {dims.map((d, i) => {
          const angle = -Math.PI / 2 + i * angleStep;
          const lx = cx + (r + 16) * Math.cos(angle);
          const ly = cy + (r + 16) * Math.sin(angle);
          return <text key={i} x={lx} y={ly + 3} textAnchor="middle" fill={TEXT_DIM} fontSize="8">{d.label}</text>;
        })}
      </svg>
    </div>
  );
};

// ═══════════════════════════════════════════
// 1.4 人生八维度卡片网格
// ═══════════════════════════════════════════

const LIFE_DIMENSIONS: { key: LifeDimKey; label: string; icon: string }[] = [
  { key: 'family', label: '家庭', icon: '🏠' },
  { key: 'character', label: '性格', icon: '🧠' },
  { key: 'education', label: '学业', icon: '📚' },
  { key: 'work', label: '工作', icon: '💼' },
  { key: 'career', label: '事业', icon: '🚀' },
  { key: 'marriage', label: '姻缘', icon: '💕' },
  { key: 'wealth', label: '财富', icon: '💰' },
  { key: 'health', label: '健康', icon: '🏥' },
];

const DimensionCards: React.FC<{ report?: ComprehensiveBaziReport }> = ({ report }) => {
  const la = report?.lifeAnalysis as Record<LifeDimKey, DimensionAnalysis> | undefined;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
      {LIFE_DIMENSIONS.map(dim => {
        const data: DimensionAnalysis | undefined = la ? la[dim.key] : undefined;
        const score = data?.score ?? 0;
        const level = data?.level ?? '-';
        const analysis = data?.analysis?.slice(0, 40) ?? '暂无分析';
        const favYears = data?.favorableYears?.slice(0, 3) ?? [];
        const unfavYears = data?.unfavorableYears?.slice(0, 2) ?? [];

        return (
          <div key={dim.key} style={{
            backgroundColor: CARD_BG, border: `1px solid ${BORDER}`,
            borderRadius: 10, padding: '12px 14px',
            display: 'flex', flexDirection: 'column', gap: 4,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: TEXT_BRIGHT }}>
                {dim.icon} {dim.label}
              </span>
              <span style={{ fontSize: '0.72rem', color: levelColor(level) }}>{stars(score)} {level}</span>
            </div>
            <div style={{ fontSize: '0.72rem', color: TEXT_MID, lineHeight: 1.4 }}>{analysis}…</div>
            {data?.keyFactors && data.keyFactors.length > 0 && (
              <div style={{ fontSize: '0.68rem', color: TEXT_DIM }}>
                关键: {data.keyFactors.slice(0, 2).join(' / ')}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, fontSize: '0.65rem', marginTop: 2 }}>
              {favYears.length > 0 && <span style={{ color: '#22c55e' }}>利: {favYears.join('/')}</span>}
              {unfavYears.length > 0 && <span style={{ color: '#ef4444' }}>忌: {unfavYears.join('/')}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ═══════════════════════════════════════════
// 大运阶段摘要
// ═══════════════════════════════════════════

const DayunSummary: React.FC<{ details?: DayunDetail[] }> = ({ details }) => {
  if (!details || details.length === 0) return null;
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 2, letterSpacing: '0.05em' }}>▸ 大运阶段</div>
      {/* B5637：两套大运分数（用户要求"俩全留"）——这里写明是哪一套，否则与面板的 76/58 对不上 */}
      <div style={{ fontSize: '0.62rem', color: TEXT_DIM, marginBottom: 8 }}>
        此处分数＝<b>大运详批分</b>（逐运十神/神煞/长生的细则加权）；面板「大运」表的分数是<b>喜忌匹配分</b>（扶抑喜忌），两套算法不同、不可互推。
      </div>
      <div style={{ overflowX: 'auto' }}>
        <div style={{ display: 'flex', gap: 8, minWidth: 'max-content' }}>
          {details.map(d => (
            <div key={d.dayunGanZhi} style={{
              backgroundColor: CARD_BG, border: `1px solid ${BORDER}`,
              borderRadius: 8, padding: '8px 12px', minWidth: 140,
            }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: TEXT_BRIGHT }}>{d.dayunGanZhi}</div>
              <div style={{ fontSize: '0.68rem', color: TEXT_DIM }}>{d.startAge}-{d.endAge}岁 · {d.changshengStage}</div>
              <div style={{ fontSize: '0.72rem', color: levelColor(d.yongshenMatch === '喜' ? '吉' : d.yongshenMatch === '忌' ? '凶' : '平'), marginTop: 2 }}>
                {d.yongshenMatch} · 详批 {d.score}分
              </div>
              <div style={{ fontSize: '0.65rem', color: TEXT_DIM, marginTop: 2, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {d.summary.slice(0, 30)}…
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════
// 空亡 / 胎元命宫
// ═══════════════════════════════════════════

const ExtraInfo: React.FC<{ bazi: BaziChart }> = ({ bazi }) => {
  const items: { label: string; value: string }[] = [];
  if (bazi.kongwang) {
    items.push({ label: '空亡', value: (bazi.kongwang.kongwangBranches ?? []).join('') });
  }
  if (bazi.taigong) {
    items.push({ label: '胎元', value: bazi.taigong.taiyuan?.ganzhi ?? '' });
    items.push({ label: '命宫', value: bazi.taigong.minggong?.ganzhi ?? '' });
    items.push({ label: '身宫', value: bazi.taigong.shengong?.ganzhi ?? '' });
  }
  items.push({ label: '大运方向', value: `${bazi.luckDirection}行 · ${bazi.luckStartAge}岁起运` });

  if (items.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
      {items.map(item => (
        <span key={item.label} style={{
          padding: '3px 10px', borderRadius: 6,
          backgroundColor: 'rgba(99,102,241,0.08)', border: `1px solid rgba(99,102,241,0.15)`,
          fontSize: '0.72rem', color: TEXT_MID,
        }}>
          {item.label}: <b style={{ color: VIOLET }}>{item.value}</b>
        </span>
      ))}
    </div>
  );
};

// ═══════════════════════════════════════════
// 主组件
// ═══════════════════════════════════════════

const BaziSection: React.FC<BaziSectionProps> = ({ bazi, baziScoring, comprehensiveReport, dayunDetails, numingResult, hourSensitivity }) => {
  return (
    <section style={{
      backgroundColor: SECTION_BG, border: `1px solid ${BORDER}`,
      borderRadius: 14, padding: '20px 24px',
      backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
    }}>
      {/* Section 标题 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <span style={{ fontSize: '1.1rem', fontWeight: 700, color: GOLD, fontFamily: 'var(--font-serif)' }}>§1</span>
        <h2 style={{ fontSize: '1rem', fontWeight: 600, color: TEXT_BRIGHT, margin: 0 }}>八字排盘与分析</h2>
        <span style={{ fontSize: '0.72rem', color: TEXT_DIM, marginLeft: 'auto' }}>
          总评分 <b style={{ color: GOLD, fontSize: '0.88rem' }}>{baziScoring.score?.toFixed(0) ?? '-'}</b> / 100
        </span>
      </div>

      {/* 1.1 四柱排盘 */}
      <PillarTable bazi={bazi} />
      <ExtraInfo bazi={bazi} />

      {/* 1.2 核心分析 */}
      <div style={{ marginTop: 16 }}>
        <CoreAnalysis scoring={baziScoring} />
      </div>

      {/* 1.3 五行力量 + 雷达图 并排 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
        <WuxingBarChart scoring={baziScoring} comprehensiveReport={comprehensiveReport} bazi={bazi} />
        <RadarChart report={comprehensiveReport} />
      </div>

      {/* 大运阶段摘要 */}
      <DayunSummary details={dayunDetails} />

      {/* 1.4 人生八维度卡片 */}
      <div style={{ marginTop: 16 }}>
        <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 8, letterSpacing: '0.05em' }}>▸ 人生八维度</div>
        <DimensionCards report={comprehensiveReport} />
      </div>

      {/* 女命专用分析 */}
      {numingResult && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 8, letterSpacing: '0.05em' }}>▸ 女命专用分析</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
            {/* 夫星分析 */}
            <div style={{ backgroundColor: CARD_BG, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '10px 14px' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: TEXT_BRIGHT }}>夫星: {numingResult.husbandStar.primaryStar}</div>
              <div style={{ fontSize: '0.68rem', color: TEXT_DIM, marginTop: 4 }}>星力: {numingResult.husbandStar.strength}/100</div>
              <div style={{ fontSize: '0.68rem', color: TEXT_MID, marginTop: 2 }}>{numingResult.husbandStar.analysis.slice(0, 60)}…</div>
            </div>
            {/* 子星分析 */}
            <div style={{ backgroundColor: CARD_BG, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '10px 14px' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: TEXT_BRIGHT }}>子星: {numingResult.childStar.primaryStar}</div>
              <div style={{ fontSize: '0.68rem', color: TEXT_DIM, marginTop: 4 }}>星力: {numingResult.childStar.strength}/100</div>
              <div style={{ fontSize: '0.68rem', color: TEXT_MID, marginTop: 2 }}>{numingResult.childStar.analysis.slice(0, 60)}…</div>
            </div>
            {/* 婚姻评估 */}
            <div style={{ backgroundColor: CARD_BG, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '10px 14px' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: TEXT_BRIGHT }}>婚姻评估: {numingResult.marriage.score}/100</div>
              <div style={{ fontSize: '0.68rem', color: numingResult.marriage.kefuRisk ? '#ef4444' : '#22c55e', marginTop: 4 }}>
                {numingResult.marriage.kefuRisk ? '⚠ 克夫风险' : '✓ 无克夫风险'}
              </div>
              <div style={{ fontSize: '0.68rem', color: TEXT_MID, marginTop: 2 }}>{numingResult.marriage.analysis.slice(0, 60)}…</div>
            </div>
            {/* 子女评估 */}
            <div style={{ backgroundColor: CARD_BG, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '10px 14px' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: TEXT_BRIGHT }}>子女评估: {numingResult.children.score}/100</div>
              <div style={{ fontSize: '0.68rem', color: numingResult.children.wuziRisk ? '#ef4444' : '#22c55e', marginTop: 4 }}>
                {numingResult.children.wuziRisk ? '⚠ 无子风险' : '✓ 子女缘佳'}
              </div>
              <div style={{ fontSize: '0.68rem', color: TEXT_MID, marginTop: 2 }}>{numingResult.children.analysis.slice(0, 60)}…</div>
            </div>
          </div>
          <div style={{ fontSize: '0.72rem', color: TEXT_MID, marginTop: 8, lineHeight: 1.5 }}>{numingResult.summary.slice(0, 120)}…</div>
        </div>
      )}

      {/* 时辰敏感性分析 */}
      {hourSensitivity && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 8, letterSpacing: '0.05em' }}>▸ 时辰敏感性分析</div>
          <div style={{ backgroundColor: CARD_BG, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '12px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: TEXT_BRIGHT }}>
                  确定性: {hourSensitivity.certainty === 'high' ? '高' : hourSensitivity.certainty === 'medium' ? '中' : '低'}
                </span>
                <span style={{ fontSize: '0.72rem', color: TEXT_DIM, marginLeft: 8 }}>({hourSensitivity.certaintyScore}/100)</span>
              </div>
              <div style={{ fontSize: '0.72rem', color: VIOLET }}>
                推荐时辰: <b>{hourSensitivity.recommendedHourName}</b>
              </div>
            </div>
            <div style={{ fontSize: '0.72rem', color: TEXT_MID, marginTop: 6 }}>{hourSensitivity.reason.slice(0, 100)}…</div>
            {/* 12时辰排名条 */}
            <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {hourSensitivity.hourComparisons
                .sort((a, b) => b.score - a.score)
                .slice(0, 6)
                .map((h, i) => (
                  <span key={h.hour} style={{
                    padding: '2px 8px', borderRadius: 6, fontSize: '0.65rem',
                    backgroundColor: i === 0 ? 'rgba(34,197,94,0.15)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${i === 0 ? 'rgba(34,197,94,0.3)' : BORDER}`,
                    color: i === 0 ? '#22c55e' : TEXT_DIM,
                  }}>
                    {h.hourName}时 {h.score}分
                  </span>
                ))}
            </div>
            <div style={{ fontSize: '0.65rem', color: TEXT_DIM, marginTop: 6 }}>{hourSensitivity.recommendation.slice(0, 80)}…</div>
          </div>
        </div>
      )}
    </section>
  );
};

export default BaziSection;
