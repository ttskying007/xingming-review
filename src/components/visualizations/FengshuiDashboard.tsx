/**
 * 风水概览仪表盘（V1.5）
 *
 * 四面板（阴宅/阳宅/门店/罗盘）共用的概览组件：
 * - 五维评分条（龙/砂/水/穴/明堂 或阳宅自定义维度）
 * - 格局标签（旺山旺向/伏吟反吟等，tone 着色，可带 termId 弹术语卡）
 * - 凶煞计数（从 annotations 自动统计冲煞/凶位标注）
 * - 热区极值（E1.4 穴位吉凶热区 min/max）
 * - 联动条目：带 linkId 的标注列表，data-fs-link 锚点 + 点击 flyTo 地图（V1.4 双向联动）
 */

import React, { useMemo } from 'react';
import type { MapAnnotation, AnnotationTone } from '../../engine/fengshui/annotation_schema';
import { FS_COLORS, resolveAnnotationStyle } from '../../engine/fengshui/annotation_schema';
import type { DayHourFeixingResult, DutianShaResult } from '../../engine/fengshui/yang/riri_feixing';
import { PALACE_NAMES } from '../../engine/fengshui/yang/riri_feixing';
import { emitTermClick } from './fs_event_bus';
import { focusLinkOnMap } from '../../hooks/useLinkFocus';

export interface DashboardScore {
  label: string;
  score: number;
  /** 满分（默认 100） */
  max?: number;
}

export interface DashboardPattern {
  label: string;
  tone: AnnotationTone;
  /** 关联术语（点击弹术语卡） */
  termId?: string;
  /** 关联地图标注（点击 flyTo） */
  linkId?: string;
}

export interface FengshuiDashboardProps {
  title?: string;
  /** 五维分（龙砂水穴明堂等） */
  scores?: DashboardScore[];
  /** 格局标签 */
  patterns?: DashboardPattern[];
  /** 全部标注（自动统计凶煞计数 + 提取联动条目） */
  annotations?: MapAnnotation[];
  /** 热区极值（E1.4 输出的 min/max 分） */
  heatmap?: { min: number; max: number } | null;
  /** B2768：评分数据来源徽章——合成 DEM 评分给「真实分析」印象（用户反馈），数字旁强制标注来源 */
  dataSourceBadge?: { label: string; synthetic: boolean };
  className?: string;
}

const TONE_BADGE: Record<AnnotationTone, { bg: string; fg: string }> = {
  auspicious: { bg: 'rgba(34,197,94,0.15)', fg: FS_COLORS.auspicious },
  inauspicious: { bg: 'rgba(239,68,68,0.15)', fg: FS_COLORS.inauspicious },
  warning: { bg: 'rgba(245,158,11,0.15)', fg: FS_COLORS.warning },
  info: { bg: 'rgba(148,163,184,0.15)', fg: FS_COLORS.info },
  neutral: { bg: 'rgba(148,163,184,0.1)', fg: '#cbd5e1' },
};

function scoreColor(pct: number): string {
  if (pct >= 0.75) return FS_COLORS.auspicious;
  if (pct >= 0.5) return FS_COLORS.mingtang;
  if (pct >= 0.3) return FS_COLORS.warning;
  return FS_COLORS.inauspicious;
}

/** 联动条目上限（按 priority 降序截断，避免长列表） */
const MAX_LINK_ITEMS = 10;

/**
 * 从玄空 SchoolResult.details 构建格局标签（阳宅/门店面板共用）
 * 兼容 checkFourPatterns + E2.1 analyzeExtendedPatterns 的输出结构
 */
export function buildXuankongPatternTags(details: Record<string, unknown> | undefined): DashboardPattern[] {
  if (!details) return [];
  const termId = 'xuankong_qidageju';
  const p = details.patterns as Record<string, boolean> | undefined;
  const ep = details.extendedPatterns as {
    heShi?: { shanXiangHeShi: boolean; shanYunHeShi: boolean; xiangYunHeShi: boolean };
    fuyinFanyin?: { mountainFuyin: boolean; facingFuyin: boolean; mountainFanyin: boolean; facingFanyin: boolean };
    sanBanGua?: { isSanBanGua: boolean; isLianZhu: boolean };
  } | undefined;
  const tags: DashboardPattern[] = [];
  if (p?.wangShanWangXiang) tags.push({ label: '旺山旺向', tone: 'auspicious', termId });
  if (p?.shangShanXiaShui) tags.push({ label: '上山下水', tone: 'inauspicious', termId });
  if (p?.shuangXingDaoZuo) tags.push({ label: '双星到坐', tone: 'warning', termId });
  if (p?.shuangXingDaoXiang) tags.push({ label: '双星到向', tone: 'warning', termId });
  const h = ep?.heShi;
  if (h && (h.shanXiangHeShi || h.shanYunHeShi || h.xiangYunHeShi)) tags.push({ label: '全盘合十', tone: 'auspicious', termId });
  const f = ep?.fuyinFanyin;
  if (f && (f.mountainFuyin || f.facingFuyin)) tags.push({ label: '伏吟', tone: 'inauspicious', termId });
  if (f && (f.mountainFanyin || f.facingFanyin)) tags.push({ label: '反吟', tone: 'inauspicious', termId });
  const s = ep?.sanBanGua;
  if (s?.isLianZhu) tags.push({ label: '连珠三般卦', tone: 'auspicious', termId });
  else if (s?.isSanBanGua) tags.push({ label: '父母三般卦', tone: 'auspicious', termId });
  // W7 术语落地：运盘山向（星盘存在即挂）/ 下卦替卦 / 城门诀 / 零正神
  const chart = details.chart as { period?: number; isReplacement?: boolean } | undefined;
  if (chart?.period) {
    tags.push({ label: `${chart.period}运星盘`, tone: 'info', termId: 'xuankong_yunshanxiang' });
    tags.push({
      label: chart.isReplacement ? '兼向替卦' : '下卦正向',
      tone: chart.isReplacement ? 'warning' : 'info',
      termId: 'xuankong_xiagua_tigua',
    });
  }
  const cm = details.chengMen as { hasChengMen?: boolean; chengMenDirections?: string[] } | undefined;
  if (cm?.hasChengMen) tags.push({ label: `城门可用×${cm.chengMenDirections?.length || 1}`, tone: 'auspicious', termId: 'xuankong_chengmen' });
  const lz = details.lingZheng as { zhengShenPositions?: string[]; lingShenPositions?: string[] } | undefined;
  if (lz && ((lz.zhengShenPositions?.length || 0) > 0 || (lz.lingShenPositions?.length || 0) > 0)) {
    tags.push({ label: `正神${lz.zhengShenPositions?.length || 0}位·零神${lz.lingShenPositions?.length || 0}位`, tone: 'info', termId: 'xuankong_lingzheng' });
  }
  return tags;
}

/**
 * 从流日流时飞星 + 都天杀结果构建格局标签（E2.2 接线，仿 buildXuankongPatternTags）：
 * 日/时入中挂 liunian_siliu，五黄飞临挂 liunian_wuhuang（linkId 联动地图宫位标注），
 * 都天杀挂 liunian_dutian。
 */
export function buildDayHourTags(
  dayHour: DayHourFeixingResult | null | undefined,
  dutian?: DutianShaResult | null,
): DashboardPattern[] {
  const tags: DashboardPattern[] = [];
  if (dayHour) {
    tags.push({ label: `${dayHour.dayGanzhi}日 ${dayHour.dayCenterStar}入中`, tone: 'info', termId: 'liunian_siliu' });
    tags.push({ label: `${dayHour.hourBranch}时 ${dayHour.hourCenterStar}入中`, tone: 'info', termId: 'liunian_siliu' });
    if (dayHour.dayWuhuangPalace >= 0 && dayHour.dayWuhuangPalace !== 4) {
      const p = dayHour.dayWuhuangPalace;
      tags.push({ label: `日五黄临${PALACE_NAMES[p]}`, tone: 'inauspicious', termId: 'liunian_wuhuang', linkId: `day-star-${PALACE_NAMES[p]}` });
    }
    if (dayHour.hourWuhuangPalace >= 0 && dayHour.hourWuhuangPalace !== 4 && dayHour.hourWuhuangPalace !== dayHour.dayWuhuangPalace) {
      const p = dayHour.hourWuhuangPalace;
      tags.push({ label: `时五黄临${PALACE_NAMES[p]}`, tone: 'warning', termId: 'liunian_wuhuang', linkId: `day-star-${PALACE_NAMES[p]}` });
    }
  }
  if (dutian && dutian.shaBranches.length >= 2) {
    tags.push({ label: `都天杀·${dutian.shaBranches.join('、')}`, tone: 'inauspicious', termId: 'liunian_dutian' });
  }
  return tags;
}

export default function FengshuiDashboard({
  title = '风水概览',
  scores,
  patterns,
  annotations,
  heatmap,
  dataSourceBadge,
  className = '',
}: FengshuiDashboardProps) {
  // 凶煞计数与联动条目从标注中一次性提取
  const { shaCount, jiCount, linkItems } = useMemo(() => {
    const annos = annotations || [];
    let sha = 0;
    let ji = 0;
    const links: MapAnnotation[] = [];
    for (const a of annos) {
      if (a.tone === 'inauspicious' || a.category === 'chongsha') sha += 1;
      else if (a.tone === 'auspicious') ji += 1;
      if (a.linkId && a.label) links.push(a);
    }
    links.sort((x, y) => (y.priority ?? 0) - (x.priority ?? 0));
    // linkId 去重（同一 linkId 只保留最高优先级一条）
    const seen = new Set<string>();
    const deduped = links.filter((a) => {
      if (seen.has(a.linkId as string)) return false;
      seen.add(a.linkId as string);
      return true;
    });
    return { shaCount: sha, jiCount: ji, linkItems: deduped.slice(0, MAX_LINK_ITEMS) };
  }, [annotations]);

  const hasContent =
    (scores && scores.length > 0) ||
    (patterns && patterns.length > 0) ||
    (annotations && annotations.length > 0) ||
    heatmap;
  // 空态不再静默 return null：保留容器样式渲染占位提示，避免用户误判功能缺失
  if (!hasContent) {
    return (
      <div
        className={`rounded-xl border border-white/10 bg-[#0d0d1a]/70 p-3 flex flex-col gap-2 ${className}`}
      >
        <span className="text-xs font-bold text-slate-200">{title}</span>
        <p className="text-[10px] text-slate-500">
          暂无格局数据——请在地图选点并绘制户型后查看形家/六事/飞星分析
        </p>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-white/10 bg-[#0d0d1a]/70 p-3 flex flex-col gap-3 ${className}`}
    >
      {/* 标题 + 吉凶计数 + B2768 数据来源徽章 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-bold text-slate-200">{title}</span>
          {dataSourceBadge && (
            <span
              title={dataSourceBadge.synthetic
                ? '当前评分基于合成 DEM 数据（真实数据源全部失败时的兜底），数字仅示意引擎逻辑，不代表真实地貌结论'
                : `评分数据来源：${dataSourceBadge.label}`}
              className={`text-[11px] px-1 py-px rounded border whitespace-nowrap ${dataSourceBadge.synthetic
                ? 'bg-amber-950/50 border-amber-500/40 text-amber-400'
                : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-400'}`}
            >
              {dataSourceBadge.synthetic ? '⚠ 合成 DEM' : `✓ ${dataSourceBadge.label}`}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[10px]">
          <span style={{ color: FS_COLORS.auspicious }}>吉 {jiCount}</span>
          <span style={{ color: FS_COLORS.inauspicious }}>凶煞 {shaCount}</span>
        </div>
      </div>

      {/* 五维评分条 */}
      {scores && scores.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {scores.map((s) => {
            const max = s.max ?? 100;
            const pct = max > 0 ? Math.max(0, Math.min(1, s.score / max)) : 0;
            return (
              <div key={s.label} className="flex items-center gap-2">
                <span className="text-[10px] text-slate-400 w-14 shrink-0">{s.label}</span>
                <div className="flex-1 h-1.5 rounded-full bg-white/5 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct * 100}%`, backgroundColor: scoreColor(pct) }}
                  />
                </div>
                <span className="text-[10px] text-slate-300 w-8 text-right shrink-0">
                  {Math.round(s.score)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* 格局标签 */}
      {patterns && patterns.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {patterns.map((p, i) => {
            const badge = TONE_BADGE[p.tone] || TONE_BADGE.neutral;
            const clickable = !!(p.termId || p.linkId);
            return (
              <button
                key={`${p.label}-${i}`}
                type="button"
                disabled={!clickable}
                onClick={() => {
                  if (p.termId) emitTermClick(p.termId);
                  else if (p.linkId) focusLinkOnMap(p.linkId);
                }}
                className={`px-1.5 py-0.5 rounded text-[10px] border border-white/10 ${clickable ? 'cursor-pointer hover:brightness-125' : 'cursor-default'}`}
                style={{ backgroundColor: badge.bg, color: badge.fg }}
                title={p.termId ? '点击查看术语释义' : p.linkId ? '点击在地图定位' : undefined}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      )}

      {/* 热区极值 */}
      {heatmap && (
        <div className="flex items-center gap-2 text-[10px] text-slate-400">
          <span>热区评分</span>
          <span style={{ color: FS_COLORS.inauspicious }}>低 {Math.round(heatmap.min)}</span>
          <div
            className="flex-1 h-1.5 rounded-full"
            style={{
              background:
                'linear-gradient(to right, rgb(59,76,192), rgb(80,180,200), rgb(120,200,120), rgb(230,200,80), rgb(220,60,50))',
            }}
          />
          <span style={{ color: FS_COLORS.auspicious }}>高 {Math.round(heatmap.max)}</span>
        </div>
      )}

      {/* 联动条目（V1.4 图↔文锚点） */}
      {linkItems.length > 0 && (
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] font-bold text-slate-500">要素定位（点击在地图高亮）</span>
          {linkItems.map((a) => {
            const style = resolveAnnotationStyle(a);
            return (
              <button
                key={a.id}
                type="button"
                data-fs-link={a.linkId}
                onClick={() => focusLinkOnMap(a.linkId as string)}
                className="flex items-center gap-1.5 px-1.5 py-1 rounded text-left hover:bg-white/5 cursor-pointer"
              >
                <span
                  className="inline-block w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: style.color }}
                />
                <span className="text-[10px] text-slate-300 truncate">
                  {style.symbol ? `${style.symbol} ` : ''}
                  {a.label}
                  {a.value !== undefined ? ` (${Math.round(a.value)})` : ''}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
