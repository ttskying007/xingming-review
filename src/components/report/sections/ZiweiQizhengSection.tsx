/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * §2 紫微斗数 + 七政四余并排 — 报告Section组件
 *
 * 左右并排布局 (CSS Grid 2列)：
 *   左列：紫微斗数（盘面SVG / 格局 / 夹照 / 大限 / 飞星 / 自化 / 多层飞星 / 流运 / 小限 / 先天后天 / 飞化互涉 / 太微赋）
 *   右列：七政四余（星盘SVG / 格局 / 恩用仇难 / 规则覆盖 / 交会 / 限运体用 / 星曜力量）
 */

import React from 'react';
import type { ZiweiChart, ZiweiPalace } from '../../../engine/ziwei/ziwei_engine.ts';
import type { DetectedPattern } from '../../../engine/ziwei/ziwei_patterns.ts';
import type { JiazhaoAnalysis } from '../../../engine/ziwei/ziwei_jiazhao.ts';
import type { ZiHuaResult } from '../../../engine/ziwei/ziwei_zihua.ts';
import type { MultiLevelFlyingStar, StarInteraction, FlyingStarLayer } from '../../../engine/ziwei/ziwei_flying_star.ts';
import type { TransitResult, TripleOverlay } from '../../../engine/ziwei/ziwei_transit.ts';
import type { XiaoxianResult } from '../../../engine/ziwei/ziwei_xiaoxian.ts';
import type { XiantianHoutianComparison } from '../../../engine/ziwei/ziwei_xiantian_houtian.ts';
import type { AstroChart, FullXMSYReport, DetectedGuolaoPattern, Conjunction, EnnYongChouNan, StarPower } from '../../../engine/types.ts';
import type { LimitTiyong } from '../../../engine/limit_tiyong.ts';
import { formatPatternLevel } from '../../../utils/display_labels';   // B5336

// ═══════════════════════════════════════════
// Props
// ═══════════════════════════════════════════

export interface ZiweiQizhengSectionProps {
  ziweiChart?: ZiweiChart;
  astroChart?: AstroChart;
  report?: FullXMSYReport;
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
const GREEN = '#22c55e';
const RED = '#ef4444';

function levelBadge(level: string): React.CSSProperties {
  const colorMap: Record<string, string> = {
    '上': GREEN, '中': GOLD, '下': RED,
    '贵格': GREEN, '富格': GOLD, '寿格': VIOLET, '贱格': RED, '凶格': RED,
  };
  return {
    padding: '1px 6px', borderRadius: 4, fontSize: '0.65rem', fontWeight: 600,
    backgroundColor: `${colorMap[level] ?? TEXT_DIM}22`,
    color: colorMap[level] ?? TEXT_DIM,
  };
}

function statusIcon(status: string): string {
  if (status === '成') return '✅';
  if (status === '破') return '❌';
  if (status === '救') return '🔄';
  return '·';
}

function effectColor(effect: string): string {
  if (effect === 'auspicious') return GREEN;
  if (effect === 'inauspicious') return RED;
  return TEXT_DIM;
}

// ═══════════════════════════════════════════
// 通用卡片组件
// ═══════════════════════════════════════════

const InfoCard: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div style={{
    backgroundColor: CARD_BG, border: `1px solid ${BORDER}`,
    borderRadius: 8, padding: '10px 12px',
  }}>
    <div style={{ fontSize: '0.72rem', color: GOLD, fontWeight: 600, marginBottom: 6, letterSpacing: '0.04em' }}>
      {title}
    </div>
    {children}
  </div>
);

// ═══════════════════════════════════════════
// 紫微盘面缩略 SVG
// ═══════════════════════════════════════════

const ZiweiMiniChart: React.FC<{ chart: ZiweiChart }> = ({ chart }) => {
  const palaces = chart.palaces;
  const size = 220;
  const cellSize = size / 4;
  const positions: [number, number][] = [
    [0, 3], [1, 3], [2, 3], [3, 3],
    [3, 2], [3, 1], [3, 0],
    [2, 0], [1, 0], [0, 0],
    [0, 1], [0, 2],
  ];

  return (
    <svg viewBox={`0 0 ${size} ${size}`} style={{ width: '100%', maxHeight: 180, margin: '0 auto', display: 'block' }}>
      {palaces.slice(0, 12).map((p: ZiweiPalace, i: number) => {
        const [col, row] = positions[i] ?? [0, 0];
        const x = col * cellSize;
        const y = row * cellSize;
        const isMing = i === chart.mingGong;
        const allStars = [...p.mainStars, ...p.auxStars.slice(0, 1)];
        return (
          <g key={i}>
            <rect x={x} y={y} width={cellSize} height={cellSize}
              fill={isMing ? 'rgba(217,119,6,0.08)' : 'rgba(255,255,255,0.01)'}
              stroke={isMing ? GOLD : 'rgba(255,255,255,0.06)'} strokeWidth={0.5} />
            <text x={x + cellSize / 2} y={y + 9} textAnchor="middle" fill={isMing ? GOLD : TEXT_DIM} fontSize="5.5" fontWeight={isMing ? 700 : 400}>
              {p.name}
            </text>
            <text x={x + cellSize / 2} y={y + 18} textAnchor="middle" fill={TEXT_MID} fontSize="4.5">
              {allStars.slice(0, 3).join(' ')}
            </text>
            {p.sihua.length > 0 && (
              <text x={x + cellSize / 2} y={y + cellSize - 4} textAnchor="middle" fill={VIOLET} fontSize="4">
                {p.sihua.join('')}
              </text>
            )}
          </g>
        );
      })}
      <text x={size / 2} y={size / 2 - 6} textAnchor="middle" fill={GOLD} fontSize="7" fontWeight={700}>
        {chart.nayin}
      </text>
      <text x={size / 2} y={size / 2 + 6} textAnchor="middle" fill={TEXT_DIM} fontSize="5">
        {chart.wuxingJu}局 · {chart.mingzhuStar ?? '命主未判定'}
      </text>
    </svg>
  );
};

// ═══════════════════════════════════════════
// 七政星盘缩略 SVG
// ═══════════════════════════════════════════

const QizhengMiniChart: React.FC<{ astro: AstroChart }> = ({ astro }) => {
  const cx = 100, cy = 100, r = 80;
  const stars: import('../../../engine/types.ts').StarPosition[] = Object.values(astro.stars ?? {});
  const palaceLines = Array.from({ length: 12 }, (_, i) => {
    const angle = (i * 30 - 90) * Math.PI / 180;
    return { x1: cx, y1: cy, x2: cx + r * Math.cos(angle), y2: cy + r * Math.sin(angle) };
  });

  return (
    <svg viewBox="0 0 200 200" style={{ width: '100%', maxHeight: 180, margin: '0 auto', display: 'block' }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={0.5} />
      <circle cx={cx} cy={cy} r={r * 0.6} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth={0.5} />
      {palaceLines.map((l, i) => (
        <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="rgba(255,255,255,0.05)" strokeWidth={0.3} />
      ))}
      {stars.map((star, i) => {
        const angle = ((star.longitude ?? 0) - 90) * Math.PI / 180;
        const dist = r * 0.75;
        const sx = cx + dist * Math.cos(angle);
        const sy = cy + dist * Math.sin(angle);
        const isMain = ['太阳', '太阴', '木星', '火星', '土星', '金星', '水星'].includes(star.name);
        return (
          <g key={i}>
            <circle cx={sx} cy={sy} r={isMain ? 3 : 1.5}
              fill={isMain ? GOLD : VIOLET} opacity={isMain ? 0.9 : 0.5} />
            {isMain && (
              <text x={sx} y={sy - 5} textAnchor="middle" fill={TEXT_DIM} fontSize="4.5">
                {star.name}
              </text>
            )}
          </g>
        );
      })}
      <text x={cx} y={cy - 4} textAnchor="middle" fill={GOLD} fontSize="6" fontWeight={700}>
        {astro.mingGongName ?? '命'}
      </text>
      <text x={cx} y={cy + 8} textAnchor="middle" fill={TEXT_DIM} fontSize="4.5">
        {astro.mingDuName ?? ''}
      </text>
    </svg>
  );
};

// ═══════════════════════════════════════════
// 紫微格局列表
// ═══════════════════════════════════════════

const ZiweiPatterns: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const patterns: DetectedPattern[] = report?.ziweiPatterns ?? [];
  if (patterns.length === 0) {
    return <InfoCard title="▸ 紫微格局"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无格局数据</div></InfoCard>;
  }
  return (
    <InfoCard title="▸ 紫微格局">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {patterns.slice(0, 8).map((p, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem' }}>
            <span style={levelBadge(p.level as string)}>{formatPatternLevel(p.level)}</span>
            <span style={{ color: TEXT_BRIGHT, fontWeight: 500 }}>{p.name}</span>
            <span style={{ color: p.broken ? RED : p.rescued ? VIOLET : GREEN, fontSize: '0.68rem' }}>
              {statusIcon(p.broken ? (p.rescued ? '救' : '破') : '成')}
              {p.broken && !p.rescued && p.breakReason && <span style={{ color: TEXT_DIM }}> {p.breakReason.slice(0, 20)}</span>}
            </span>
          </div>
        ))}
        {patterns.length > 8 && <div style={{ fontSize: '0.68rem', color: TEXT_DIM }}>共 {patterns.length} 个格局，列前 8</div>}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微夹照分析
// ═══════════════════════════════════════════

const ZiweiJiazhao: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const analyses: JiazhaoAnalysis[] = report?.ziweiJiazhao ?? [];
  if (analyses.length === 0) {
    return <InfoCard title="▸ 夹照分析"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无夹照数据</div></InfoCard>;
  }
  return (
    <InfoCard title="▸ 夹照分析">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {analyses.slice(0, 5).map((a, i) => (
          <div key={i} style={{ fontSize: '0.72rem', color: TEXT_MID }}>
            <b style={{ color: TEXT_BRIGHT }}>{a.palace}</b>
            <span style={{ color: TEXT_DIM }}> 前:{a.frontPalace?.name ?? '-'} 后:{a.backPalace?.name ?? '-'}</span>
            <span style={{ marginLeft: 4, color: a.combinedScore >= 60 ? GREEN : a.combinedScore >= 40 ? GOLD : RED }}>
              {a.combinedScore}分
            </span>
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微大限详情
// ═══════════════════════════════════════════

const ZiweiDaxian: React.FC<{ chart?: ZiweiChart }> = ({ chart }) => {
  const daxian = chart?.daxian ?? [];
  if (daxian.length === 0) {
    return <InfoCard title="▸ 当前大限"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无大限数据</div></InfoCard>;
  }
  return (
    <InfoCard title="▸ 大限阶段">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {daxian.map((dx, i) => (
          <span key={i} style={{
            padding: '2px 8px', borderRadius: 4, fontSize: '0.68rem',
            backgroundColor: 'rgba(99,102,241,0.06)', border: `1px solid rgba(99,102,241,0.12)`,
            color: TEXT_MID,
          }}>
            {dx.startAge}-{dx.endAge}岁
          </span>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微飞星四化
// ═══════════════════════════════════════════

const ZiweiFlyingStar: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const sihua = report?.ziweiChart?.sihua;
  if (!sihua) {
    return <InfoCard title="▸ 飞星四化"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无四化数据</div></InfoCard>;
  }
  const items = [
    { label: '化禄', value: sihua.lu, color: GREEN },
    { label: '化权', value: sihua.quan, color: GOLD },
    { label: '化科', value: sihua.ke, color: VIOLET },
    { label: '化忌', value: sihua.ji, color: RED },
  ];
  return (
    <InfoCard title="▸ 本命四化">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        {items.map(it => (
          <div key={it.label} style={{ fontSize: '0.75rem' }}>
            <span style={{ color: TEXT_DIM }}>{it.label}: </span>
            <b style={{ color: it.color }}>{it.value}</b>
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微自化判定
// ═══════════════════════════════════════════

const ZiweiZihua: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const zihuaList: ZiHuaResult[] = report?.ziweiZihua ?? [];
  const high = zihuaList.filter(z => z.severity === 'high');
  if (high.length === 0 && zihuaList.length === 0) {
    return <InfoCard title="▸ 自化判定"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无自化数据</div></InfoCard>;
  }
  const display = high.length > 0 ? high : zihuaList.slice(0, 5);
  return (
    <InfoCard title={`▸ 自化判定${high.length > 0 ? ` (${high.length}条高严重度)` : ''}`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {display.map((z, i) => (
          <div key={i} style={{ fontSize: '0.72rem', color: TEXT_MID }}>
            <b style={{ color: TEXT_BRIGHT }}>{z.palace}</b>
            <span style={{ color: z.auspicious === 'auspicious' ? GREEN : z.auspicious === 'inauspicious' ? RED : TEXT_DIM }}>
              {' '}{z.type}·化{z.huaType}
            </span>
            <span style={{ color: TEXT_DIM, marginLeft: 4 }}>{z.effect.slice(0, 25)}</span>
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微多层飞星四化交互 (P0 新增)
// ═══════════════════════════════════════════

const ZiweiMultiLevelFlying: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const mfs = report?.multiLevelFlyingStar;
  if (!mfs) {
    return <InfoCard title="▸ 多层飞星四化"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无多层飞星数据</div></InfoCard>;
  }

  const layers: { label: string; layer: FlyingStarLayer | null }[] = [
    { label: '本命', layer: mfs.natal },
    { label: '大限', layer: mfs.daxian },
    { label: '流年', layer: mfs.liunian },
    { label: '流月', layer: mfs.liuyue },
  ];

  const interactions = mfs.interactions ?? [];
  const keyInteractions = interactions.filter(i => i.effect !== 'neutral').slice(0, 5);

  return (
    <InfoCard title={`▸ 多层飞星四化${interactions.length > 0 ? ` (${interactions.length}条交互)` : ''}`}>
      {/* 四层四化总览 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3, marginBottom: 6 }}>
        {layers.filter(l => l.layer).map(l => (
          <div key={l.label} style={{ fontSize: '0.68rem', color: TEXT_MID }}>
            <span style={{ color: TEXT_DIM }}>{l.label}: </span>
            <span style={{ color: GREEN }}>禄→{l.layer!.palaceMap['化禄']?.palaceName}</span>
            {' '}<span style={{ color: RED }}>忌→{l.layer!.palaceMap['化忌']?.palaceName}</span>
          </div>
        ))}
      </div>
      {/* 关键交互 */}
      {keyInteractions.length > 0 && (
        <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 4 }}>
          {keyInteractions.map((ia, i) => (
            <div key={i} style={{ fontSize: '0.68rem', color: effectColor(ia.effect), marginBottom: 2 }}>
              <span style={{ fontWeight: 600 }}>
                {ia.type === 'self_transform' ? '自化' : ia.type === 'inter_transform' ? '互化' : '交驰'}
              </span>
              {' '}{ia.huaType} · {ia.star}
              <span style={{ color: TEXT_DIM, marginLeft: 4 }}>{ia.description.slice(0, 30)}</span>
            </div>
          ))}
        </div>
      )}
      {/* 综合摘要 */}
      {mfs.summary && (
        <div style={{ fontSize: '0.68rem', color: TEXT_MID, marginTop: 4, fontStyle: 'italic' }}>{mfs.summary}</div>
      )}
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微流运推算 (P0 新增)
// ═══════════════════════════════════════════

const ZiweiTransitPanel: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const transit = report?.ziweiTransit;
  if (!transit) {
    return <InfoCard title="▸ 当前流运"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无流运数据</div></InfoCard>;
  }

  const layers = [
    { label: '流年', data: transit.liunian },
    { label: '流月', data: transit.liuyue },
    { label: '流日', data: transit.liuri },
    { label: '流时', data: transit.liushi },
  ];

  const overlayAssessment = (o: TripleOverlay) =>
    o.assessment === 'auspicious' ? GREEN : o.assessment === 'inauspicious' ? RED : GOLD;

  return (
    <InfoCard title="▸ 当前流运（流年/流月/流日/流时）">
      {/* 四层流运命宫 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3, marginBottom: 6 }}>
        {layers.map(l => (
          <div key={l.label} style={{ fontSize: '0.68rem', color: TEXT_MID }}>
            <span style={{ color: TEXT_DIM }}>{l.label}: </span>
            <b style={{ color: TEXT_BRIGHT }}>{l.data.palaceName}</b>
            <span style={{ color: TEXT_DIM }}> ({l.data.dizhi})</span>
          </div>
        ))}
      </div>
      {/* 三重叠加 */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
        <div style={{
          flex: 1, padding: '3px 6px', borderRadius: 4,
          backgroundColor: `${overlayAssessment(transit.liunianOverlay)}11`,
          border: `1px solid ${overlayAssessment(transit.liunianOverlay)}33`,
          fontSize: '0.68rem', color: overlayAssessment(transit.liunianOverlay),
        }}>
          流年叠加: {transit.liunianOverlay.assessment === 'auspicious' ? '吉' : transit.liunianOverlay.assessment === 'inauspicious' ? '凶' : '平'}
        </div>
        <div style={{
          flex: 1, padding: '3px 6px', borderRadius: 4,
          backgroundColor: `${overlayAssessment(transit.liuyueOverlay)}11`,
          border: `1px solid ${overlayAssessment(transit.liuyueOverlay)}33`,
          fontSize: '0.68rem', color: overlayAssessment(transit.liuyueOverlay),
        }}>
          流月叠加: {transit.liuyueOverlay.assessment === 'auspicious' ? '吉' : transit.liuyueOverlay.assessment === 'inauspicious' ? '凶' : '平'}
        </div>
      </div>
      {/* 流年流曜组（B583：流禄/羊/陀 + 流昌/曲/魁/钺，全随流年干） */}
      {transit.liunianLiuYao && (() => {
        const ly = transit.liunianLiuYao;
        const zh = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
        // B3912：流昌/曲/魁/钺 可能是 null（年干未解析）⇒ 这一项**不渲染**，而不是标到"子"位
        const items: Array<[string, number, boolean]> = [
          ['流禄', ly.liuLu, true], ['流羊', ly.liuYang, false], ['流陀', ly.liuTuo, false],
          ...([
            ['流昌', ly.liuChang, true],
            ['流曲', ly.liuQu, true],
            ['流魁', ly.liuKui, true],
            ['流钺', ly.liuYue, true],
          ] as Array<[string, number | null, boolean]>).filter((x): x is [string, number, boolean] => typeof x[1] === 'number'),
        ];
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginBottom: 4 }}>
            {items.map(([name, idx, auspicious]) => (
              <span key={name} style={{
                padding: '1px 5px', borderRadius: 3, fontSize: '0.62rem',
                color: auspicious ? GREEN : RED,
                backgroundColor: auspicious ? `${GREEN}11` : `${RED}11`,
                border: `1px solid ${auspicious ? `${GREEN}33` : `${RED}33`}`,
              }}>{name}{zh[idx]}</span>
            ))}
          </div>
        );
      })()}
      {/* 流年博士十二神（B1288：B1286 排布接线，gender 提供时渲染；吉凶按通行惯例） */}
      {transit.liunianBoshi && (() => {
        const zh = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
        const AUSP = ['博士','力士','青龙','将军','奏书','喜神'];
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginBottom: 4 }}>
            {Object.entries(transit.liunianBoshi).map(([name, idx]) => {
              const auspicious = AUSP.includes(name);
              return (
                <span key={name} style={{
                  padding: '1px 5px', borderRadius: 3, fontSize: '0.62rem',
                  color: auspicious ? GREEN : RED,
                  backgroundColor: auspicious ? `${GREEN}11` : `${RED}11`,
                  border: `1px solid ${auspicious ? `${GREEN}33` : `${RED}33}`}`,
                }}>{name}{zh[idx]}</span>
              );
            })}
          </div>
        );
      })()}
      {/* 流年岁前十二星（B1288：B1287 排布接线；龙德/天德吉、晦气/丧门/白虎/吊客/病符等凶） */}
      {transit.liunianSuiqian && (() => {
        const zh = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
        const AUSP = ['龙德', '天德'];
        const NEUTRAL = ['岁建'];
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginBottom: 4 }}>
            {Object.entries(transit.liunianSuiqian).map(([name, idx]) => {
              const auspicious = AUSP.includes(name);
              const neutral = NEUTRAL.includes(name);
              return (
                <span key={name} style={{
                  padding: '1px 5px', borderRadius: 3, fontSize: '0.62rem',
                  color: neutral ? TEXT_MID : auspicious ? GREEN : RED,
                  backgroundColor: neutral ? `${TEXT_MID}11` : auspicious ? `${GREEN}11` : `${RED}11`,
                  border: `1px solid ${neutral ? `${TEXT_MID}33` : auspicious ? `${GREEN}33` : `${RED}33}`}`,
                }}>{name}{zh[idx]}</span>
              );
            })}
          </div>
        );
      })()}
      {/* 流年将前十二星（B1289：B1289 排布接线，流年支三合局旺支起将星；将星/岁驿吉、劫煞/灾煞/亡神等凶） */}
      {transit.liunianJiangqian && (() => {
        const zh = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
        const AUSP = ['将星', '岁驿', '华盖'];
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginBottom: 4 }}>
            {Object.entries(transit.liunianJiangqian).map(([name, idx]) => {
              const auspicious = AUSP.includes(name);
              return (
                <span key={name} style={{
                  padding: '1px 5px', borderRadius: 3, fontSize: '0.62rem',
                  color: auspicious ? GREEN : RED,
                  backgroundColor: auspicious ? `${GREEN}11` : `${RED}11`,
                  border: `1px solid ${auspicious ? `${GREEN}33` : `${RED}33}`}`,
                }}>{name}{zh[idx]}</span>
              );
            })}
          </div>
        );
      })()}
      {/* 命宫四化影响 */}
      {transit.mingGongHuaInfluence && transit.mingGongHuaInfluence.influences.length > 0 && (
        <div style={{ fontSize: '0.68rem', color: effectColor(transit.mingGongHuaInfluence.netEffect) }}>
          命宫受{transit.mingGongHuaInfluence.influences.length}重四化:
          {transit.mingGongHuaInfluence.influences.slice(0, 4).map((inf, i) => (
            <span key={i} style={{ marginLeft: 3 }}>
              {inf.level}{inf.huaType}
            </span>
          ))}
        </div>
      )}
      {transit.summary && (
        <div style={{ fontSize: '0.68rem', color: TEXT_MID, marginTop: 4, fontStyle: 'italic' }}>{transit.summary}</div>
      )}
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微小限 (P0 新增)
// ═══════════════════════════════════════════

const ZiweiXiaoxianPanel: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const xiaoxian = report?.ziweiXiaoxian;
  if (!xiaoxian || xiaoxian.length === 0) {
    return <InfoCard title="▸ 小限推算"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无小限数据</div></InfoCard>;
  }

  // Show a window around current age (approx age 30-50 range, or first 20 entries)
  const now = new Date();
  const currentAge = 30; // approximate, we show a window
  const startIdx = Math.max(0, xiaoxian.findIndex(x => x.age >= currentAge - 5));
  const windowEntries = xiaoxian.slice(startIdx, startIdx + 12);

  return (
    <InfoCard title={`▸ 小限（共${xiaoxian.length}年序列）`}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
        {windowEntries.map((xx, i) => (
          <span key={i} style={{
            padding: '2px 6px', borderRadius: 4, fontSize: '0.65rem',
            backgroundColor: 'rgba(99,102,241,0.04)', border: `1px solid rgba(99,102,241,0.1)`,
            color: TEXT_MID,
          }}>
            {xx.age}岁→<b style={{ color: TEXT_BRIGHT }}>{xx.palaceName}</b>
          </span>
        ))}
      </div>
      {windowEntries.length > 0 && (
        <div style={{ fontSize: '0.65rem', color: TEXT_DIM, marginTop: 4 }}>
          {windowEntries[0]?.reading?.slice(0, 60)}...
        </div>
      )}
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微先天/后天对比 (P0 新增)
// ═══════════════════════════════════════════

const ZiweiXiantianHoutian: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const xh = report?.ziweiXiantianHoutian;
  if (!xh) {
    return <InfoCard title="▸ 先天·后天对比"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无先天后天数据</div></InfoCard>;
  }

  return (
    <InfoCard title="▸ 先天·后天对比">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 6 }}>
        <div style={{ fontSize: '0.68rem' }}>
          <div style={{ color: VIOLET, fontWeight: 600, marginBottom: 2 }}>先天（命宫）</div>
          <div style={{ color: TEXT_MID }}>{xh.minggongPalace?.name} · {xh.minggongPalace?.dizhi}</div>
          <div style={{ color: TEXT_DIM }}>{xh.minggongPalace?.mainStars?.join(', ')}</div>
        </div>
        <div style={{ fontSize: '0.68rem' }}>
          <div style={{ color: GOLD, fontWeight: 600, marginBottom: 2 }}>后天（身宫）</div>
          <div style={{ color: TEXT_MID }}>{xh.shengongPalace?.name} · {xh.shengongPalace?.dizhi}</div>
          <div style={{ color: TEXT_DIM }}>{xh.shengongPalace?.mainStars?.join(', ')}</div>
        </div>
      </div>
      {/* 星曜差异 */}
      {xh.starDifference && (
        <div style={{ fontSize: '0.68rem', color: TEXT_MID, marginBottom: 4 }}>
          {xh.starDifference.common.length > 0 && <span>共有: {xh.starDifference.common.join(', ')} </span>}
          {xh.starDifference.uniqueToMing.length > 0 && <span style={{ color: VIOLET }}>先天独有: {xh.starDifference.uniqueToMing.join(', ')} </span>}
          {xh.starDifference.uniqueToShen.length > 0 && <span style={{ color: GOLD }}>后天独有: {xh.starDifference.uniqueToShen.join(', ')}</span>}
        </div>
      )}
      {/* 分析 */}
      {xh.analysis && (
        <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 4 }}>
          <div style={{ fontSize: '0.68rem', color: TEXT_MID, marginBottom: 2 }}>
            <b style={{ color: TEXT_BRIGHT }}>先天禀赋: </b>{xh.analysis.innateTalents?.slice(0, 40)}
          </div>
          <div style={{ fontSize: '0.68rem', color: TEXT_MID, marginBottom: 2 }}>
            <b style={{ color: TEXT_BRIGHT }}>后天发展: </b>{xh.analysis.acquiredDevelopment?.slice(0, 40)}
          </div>
          <div style={{ fontSize: '0.68rem', color: TEXT_MID }}>
            <b style={{ color: TEXT_BRIGHT }}>综合平衡: </b>{xh.analysis.balance?.slice(0, 40)}
          </div>
        </div>
      )}
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微飞化互涉 (P1 新增)
// ═══════════════════════════════════════════

const ZiweiPalaceFlyingsPanel: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const flyings = report?.ziweiPalaceFlying ?? [];
  if (flyings.length === 0) {
    return <InfoCard title="▸ 飞化互涉"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无飞化互涉数据</div></InfoCard>;
  }

  return (
    <InfoCard title={`▸ 飞化互涉 (${flyings.length}条)`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {flyings.slice(0, 6).map((f: any, i: number) => (
          <div key={i} style={{ fontSize: '0.7rem', color: TEXT_MID }}>
            <b style={{ color: TEXT_BRIGHT }}>{f.sourcePalace ?? f.palace ?? `宫${i}`}</b>
            <span style={{ color: TEXT_DIM }}> 飞{f.huaType ?? f.hua ?? ''}→</span>
            <span style={{ color: f.effect === 'auspicious' ? GREEN : f.effect === 'inauspicious' ? RED : TEXT_MID }}>
              {f.targetPalace ?? f.target ?? ''}
            </span>
            {f.description && <span style={{ color: TEXT_DIM, marginLeft: 4 }}>{f.description.slice(0, 25)}</span>}
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微大限详批展示 (P1 新增)
// ═══════════════════════════════════════════

const ZiweiDayunDetail: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const dayunReports = report?.ziweiDayunReports;
  if (!dayunReports || dayunReports.length === 0) {
    return <InfoCard title="▸ 大限详批"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无大限详批数据</div></InfoCard>;
  }
  return (
    <InfoCard title={`▸ 大限详批 (${dayunReports.length}步)`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {dayunReports.slice(0, 3).map((dr, i) => (
          <div key={i} style={{
            fontSize: '0.7rem', color: TEXT_MID,
            backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: 4, padding: '4px 6px',
          }}>
            <div style={{ fontWeight: 600, color: TEXT_BRIGHT }}>
              {dr.daxianPalace}宫 ({dr.startAge}-{dr.endAge}岁)
            </div>
            <div style={{ color: dr.score >= 60 ? GREEN : dr.score >= 40 ? GOLD : RED, marginTop: 1 }}>
              评分: {dr.score}
            </div>
            <div style={{ color: TEXT_DIM, marginTop: 1 }}>{dr.summary?.slice(0, 80)}</div>
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微宫位转换法展示 (P1 新增)
// ═══════════════════════════════════════════

const ZiweiPalaceTransforms: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const transforms = report?.palaceTransforms;
  if (!transforms || transforms.length === 0) {
    return <InfoCard title="▸ 宫位转换法"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无宫位转换数据</div></InfoCard>;
  }
  return (
    <InfoCard title={`▸ 宫位转换法 (${transforms.length}种太极点)`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {transforms.slice(0, 5).map((pt: any, i: number) => (
          <div key={i} style={{ fontSize: '0.7rem', color: TEXT_MID }}>
            <b style={{ color: TEXT_BRIGHT }}>{pt.newTaiJi || pt.originalPalace || `太极${i + 1}`}</b>
            <span style={{ color: TEXT_DIM, marginLeft: 4 }}>
              {pt.focusDomain || ''} · {pt.transformedPalaces?.length || 0}宫
            </span>
            {pt.summary && <div style={{ color: TEXT_DIM, marginTop: 1 }}>{pt.summary.slice(0, 50)}</div>}
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微骨髓赋断语展示 (P1 新增)
// ═══════════════════════════════════════════

const ZiweiGusuiReadings: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const readings = report?.ziweiGusuiReadings;
  if (!readings || readings.length === 0) {
    return <InfoCard title="▸ 骨髓赋断语"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无骨髓赋数据</div></InfoCard>;
  }
  const matched = readings.filter((r: any) => r.activated || r.matched);
  const display = matched.length > 0 ? matched : readings.slice(0, 5);
  return (
    <InfoCard title={`▸ 骨髓赋断语${matched.length > 0 ? ` (${matched.length}条匹配)` : ''}`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {display.slice(0, 6).map((r: any, i: number) => (
          <div key={i} style={{ fontSize: '0.7rem', color: TEXT_MID }}>
            <b style={{ color: TEXT_BRIGHT }}>{r.name ?? r.title ?? `条目${i + 1}`}</b>
            {r.reading && <span style={{ color: TEXT_DIM, marginLeft: 4 }}>{r.reading.slice(0, 35)}</span>}
            {r.description && <span style={{ color: TEXT_DIM, marginLeft: 4 }}>{r.description.slice(0, 35)}</span>}
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 紫微太微赋断语 (P1 新增)
// ═══════════════════════════════════════════

const ZiweiTaiweiReadings: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const readings = report?.taiweiReadings ?? [];
  if (readings.length === 0) {
    return <InfoCard title="▸ 太微赋断语"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无太微赋数据</div></InfoCard>;
  }

  const activated = readings.filter((r: any) => r.activated || r.matched);
  const display = activated.length > 0 ? activated : readings.slice(0, 5);

  return (
    <InfoCard title={`▸ 太微赋断语${activated.length > 0 ? ` (${activated.length}条激活)` : ''}`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {display.slice(0, 6).map((r: any, i: number) => (
          <div key={i} style={{ fontSize: '0.7rem', color: TEXT_MID }}>
            <b style={{ color: TEXT_BRIGHT }}>{r.name ?? r.title ?? `条目${i + 1}`}</b>
            {r.reading && <span style={{ color: TEXT_DIM, marginLeft: 4 }}>{r.reading.slice(0, 35)}</span>}
            {r.description && <span style={{ color: TEXT_DIM, marginLeft: 4 }}>{r.description.slice(0, 35)}</span>}
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 七政格局列表
// ═══════════════════════════════════════════

const QizhengPatterns: React.FC<{ astro?: AstroChart }> = ({ astro }) => {
  const patterns: DetectedGuolaoPattern[] = astro?.guolaoPatterns ?? [];
  if (patterns.length === 0) {
    return <InfoCard title="▸ 果老格局"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无格局数据</div></InfoCard>;
  }
  return (
    <InfoCard title="▸ 果老格局">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {patterns.slice(0, 8).map((p, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem' }}>
            <span style={levelBadge(p.pattern.category as string)}>{p.pattern.category}</span>
            <span style={{ color: TEXT_BRIGHT, fontWeight: 500 }}>{p.pattern.name}</span>
            <span style={{ color: p.matched ? GREEN : RED, fontSize: '0.68rem' }}>
              {p.matched ? '✅' : '❌'} {Math.round(p.confidence * 100)}%
            </span>
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 七政恩用仇难
// ═══════════════════════════════════════════

const QizhengEnYongChouNan: React.FC<{ astro?: AstroChart }> = ({ astro }) => {
  const eyc = astro?.ennYongChouNan;
  if (!eyc) {
    return <InfoCard title="▸ 恩用仇难"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无恩用仇难数据</div></InfoCard>;
  }
  const rows = [
    { label: '恩星', stars: eyc.enStars, color: GREEN },
    { label: '用星', stars: eyc.yongStars, color: GOLD },
    { label: '仇星', stars: eyc.chouStars, color: RED },
    { label: '难星', stars: eyc.nanStars, color: '#f59e0b' },
  ];
  return (
    <InfoCard title="▸ 恩用仇难">
      <div style={{ fontSize: '0.72rem', color: TEXT_DIM, marginBottom: 4 }}>体星: {eyc.tiStar} ({eyc.tiElement})</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        {rows.map(r => (
          <div key={r.label} style={{ fontSize: '0.72rem' }}>
            <span style={{ color: TEXT_DIM }}>{r.label}: </span>
            <b style={{ color: r.color }}>{r.stars?.join(', ') ?? '-'}</b>
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 七政星曜交会
// ═══════════════════════════════════════════

const QizhengConjunctions: React.FC<{ astro?: AstroChart }> = ({ astro }) => {
  const conj: Conjunction[] = astro?.conjunctions ?? [];
  if (conj.length === 0) {
    return <InfoCard title="▸ 星曜交会"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无交会数据</div></InfoCard>;
  }
  return (
    <InfoCard title="▸ 星曜交会">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {conj.slice(0, 6).map((c, i) => (
          <div key={i} style={{ fontSize: '0.72rem', color: TEXT_MID }}>
            <b style={{ color: TEXT_BRIGHT }}>{c.star1}</b>
            <span style={{
              padding: '0 4px', borderRadius: 3, fontSize: '0.65rem',
              backgroundColor: c.effect === 'auspicious' ? 'rgba(34,197,94,0.1)' : c.effect === 'inauspicious' ? 'rgba(239,68,68,0.1)' : 'rgba(255,255,255,0.03)',
              color: effectColor(c.effect),
            }}>{c.type}</span>
            <b style={{ color: TEXT_BRIGHT }}>{c.star2}</b>
            <span style={{ color: TEXT_DIM, marginLeft: 4 }}>{c.angle.toFixed(1)}° · {Math.round(c.exactness * 100)}%</span>
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 七政规则覆盖统计
// ═══════════════════════════════════════════

const QizhengRuleCoverage: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const diagnosis = report?.diagnosis;
  const domainCoverage = diagnosis?.domainCoverage;
  if (!domainCoverage) {
    return <InfoCard title="▸ 规则覆盖"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无覆盖数据</div></InfoCard>;
  }
  const domains: [string, import('../../../engine/types.ts').RuleCoverageByDomain][] = Object.entries(domainCoverage) as [string, import('../../../engine/types.ts').RuleCoverageByDomain][];
  const totalRules = domains.reduce((sum, [, v]) => sum + v.verifiedRuleCount, 0);
  const totalEvidence = domains.reduce((sum, [, v]) => sum + v.activatedEvidenceCount, 0);

  return (
    <InfoCard title="▸ 规则覆盖">
      <div style={{ fontSize: '0.75rem', color: TEXT_BRIGHT, marginBottom: 6 }}>
        总计 <b style={{ color: GOLD }}>{totalRules}</b> 条规则 · <b style={{ color: VIOLET }}>{totalEvidence}</b> 条证据激活
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
        {domains.map(([name, data]) => (
          <span key={name} style={{
            padding: '1px 6px', borderRadius: 4, fontSize: '0.65rem',
            backgroundColor: 'rgba(255,255,255,0.03)', border: `1px solid ${BORDER}`,
            color: TEXT_DIM,
          }}>
            {name}: {data.verifiedRuleCount}条
          </span>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 七政限运体用 (P0 新增)
// ═══════════════════════════════════════════

const QizhengLimitTiyong: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const limitTiyong: LimitTiyong[] = report?.limitTiyong ?? [];
  if (limitTiyong.length === 0) {
    return <InfoCard title="▸ 限运体用"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无体用数据</div></InfoCard>;
  }

  return (
    <InfoCard title={`▸ 限运体用 (${limitTiyong.length}步大限)`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {limitTiyong.slice(0, 6).map((lt, i) => (
          <div key={i} style={{ fontSize: '0.68rem', color: TEXT_MID }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b style={{ color: TEXT_BRIGHT }}>{lt.limitPalace}</b>
              <span style={{
                padding: '1px 6px', borderRadius: 4, fontSize: '0.62rem',
                backgroundColor: `${lt.score >= 60 ? GREEN : lt.score >= 40 ? GOLD : RED}22`,
                color: lt.score >= 60 ? GREEN : lt.score >= 40 ? GOLD : RED,
              }}>{lt.score}分</span>
            </div>
            <div style={{ color: TEXT_DIM, marginTop: 1 }}>
              限主:{lt.limitRuler} · 命度主:{lt.mingduRuler} · {lt.relation ?? ''}
            </div>
            {lt.analysis?.overall && (
              <div style={{ color: TEXT_DIM, marginTop: 1 }}>{lt.analysis.overall.slice(0, 40)}</div>
            )}
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 七政星曜力量量化 (P0 新增)
// ═══════════════════════════════════════════

const QizhengStarPowers: React.FC<{ report?: FullXMSYReport }> = ({ report }) => {
  const starPowers: Record<string, StarPower> = report?.starPowers ?? {};
  const entries = Object.values(starPowers);
  if (entries.length === 0) {
    return <InfoCard title="▸ 星曜力量"><div style={{ fontSize: '0.75rem', color: TEXT_DIM }}>暂无星曜力量数据</div></InfoCard>;
  }

  // Sort by totalPower descending, show top 7
  const sorted = entries.sort((a, b) => b.totalPower - a.totalPower).slice(0, 7);
  const maxPower = sorted[0]?.totalPower ?? 100;

  return (
    <InfoCard title="▸ 星曜力量量化">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {sorted.map((sp, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.68rem' }}>
            <span style={{ color: TEXT_BRIGHT, width: 28, fontWeight: 500 }}>{sp.starName}</span>
            <div style={{
              flex: 1, height: 6, borderRadius: 3,
              backgroundColor: 'rgba(255,255,255,0.04)',
              overflow: 'hidden',
            }}>
              <div style={{
                width: `${(sp.totalPower / maxPower) * 100}%`,
                height: '100%', borderRadius: 3,
                backgroundColor: sp.totalPower >= 60 ? GOLD : sp.totalPower >= 40 ? VIOLET : RED,
                opacity: 0.8,
              }} />
            </div>
            <span style={{ color: TEXT_DIM, width: 22, textAlign: 'right' }}>{sp.totalPower}</span>
          </div>
        ))}
      </div>
    </InfoCard>
  );
};

// ═══════════════════════════════════════════
// 主组件
// ═══════════════════════════════════════════

const ZiweiQizhengSection: React.FC<ZiweiQizhengSectionProps> = ({ ziweiChart, astroChart, report }) => {
  return (
    <section style={{
      backgroundColor: SECTION_BG, border: `1px solid ${BORDER}`,
      borderRadius: 14, padding: '20px 24px',
      backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
    }}>
      {/* Section 标题 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <span style={{ fontSize: '1.1rem', fontWeight: 700, color: GOLD, fontFamily: 'var(--font-serif)' }}>§2</span>
        <h2 style={{ fontSize: '1rem', fontWeight: 600, color: TEXT_BRIGHT, margin: 0 }}>紫微斗数 · 七政四余</h2>
      </div>

      {/* 左右并排 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* ── 左列：紫微斗数 ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: VIOLET, textAlign: 'center' }}>紫微斗数</div>

          {ziweiChart && <ZiweiMiniChart chart={ziweiChart} />}

          <ZiweiPatterns report={report} />
          <ZiweiJiazhao report={report} />
          <ZiweiDaxian chart={ziweiChart} />
          <ZiweiFlyingStar report={report} />
          <ZiweiZihua report={report} />
          <ZiweiMultiLevelFlying report={report} />
          <ZiweiPalaceFlyingsPanel report={report} />
          <ZiweiDayunDetail report={report} />
          <ZiweiPalaceTransforms report={report} />
          <ZiweiGusuiReadings report={report} />
          <ZiweiTransitPanel report={report} />
          <ZiweiXiaoxianPanel report={report} />
          <ZiweiXiantianHoutian report={report} />
          <ZiweiTaiweiReadings report={report} />
        </div>

        {/* ── 右列：七政四余 ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: VIOLET, textAlign: 'center' }}>七政四余</div>

          {astroChart && <QizhengMiniChart astro={astroChart} />}

          <QizhengPatterns astro={astroChart} />
          <QizhengEnYongChouNan astro={astroChart} />
          <QizhengConjunctions astro={astroChart} />
          <QizhengStarPowers report={report} />
          <QizhengLimitTiyong report={report} />
          <QizhengRuleCoverage report={report} />

          {/* 七政大运详批 */}
          {(astroChart as any)?.dayunPeriods && (astroChart as any).dayunPeriods.length > 0 && (
            <div className="bg-[#1a1a2e] rounded-lg p-3 border border-indigo-900/40">
              <h4 className="text-sm font-bold text-indigo-300 mb-2">📊 七政大运详批</h4>
              {(astroChart as any).dayunPeriods.map((period: any, i: number) => (
                <div key={i} className="mb-3 p-2 bg-[#0f0f1e] rounded border border-indigo-900/20">
                  <div className="text-xs font-bold text-amber-300">
                    第{i+1}限 ({period.startYear}-{period.endYear}) {period.startAge}-{period.endAge}岁
                  </div>
                  <div className="text-xs text-slate-300 mt-1">{period.summary || '限内星曜入宫分析'}</div>
                  {period.stars && <div className="text-[10px] text-slate-400 mt-0.5">主星：{period.stars.join('、')}</div>}
                  {period.score != null && (
                    <div className="flex items-center gap-1 mt-1">
                      <div className="h-1.5 flex-1 bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${period.score}%`, backgroundColor: period.score > 70 ? '#22c55e' : period.score > 40 ? '#eab308' : '#ef4444' }} />
                      </div>
                      <span className="text-[11px] text-slate-400">{period.score}分</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default ZiweiQizhengSection;
