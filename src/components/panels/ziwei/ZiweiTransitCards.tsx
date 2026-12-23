/**
 * B4502 —— 紫微「流年叠宫 / 流曜 / 三组十二神 / 借星」展示卡
 *
 * 数据来源（引擎早就算好，此前前端无人读，B4501 审计 16 个键）：
 * `report.ziweiTransit.{liunianOverlay,liuyueOverlay,liunianLiuYao,liunianBoshi,liunianSuiqian,liunianJiangqian}`
 * `report.ziweiChart.borrowStarResult`
 *
 * 纯展示（取值/排版在 `transit_overlay.ts`，可单测）；不改判据、不参与评分。
 */
import React from 'react';
import { Card, CardContent } from '../../ui/card.tsx';
import {
  describeTransitOverlay, liuYaoRows, twelveGodRows, describeBorrowStar,
  type PalaceLike,
} from './transit_overlay';

const ASSESS_COLOR: Record<string, string> = {
  auspicious: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/[0.06]',
  inauspicious: 'text-rose-400 border-rose-500/30 bg-rose-500/[0.06]',
  neutral: 'text-slate-300 border-slate-500/30 bg-slate-500/[0.06]',
};
const ASSESS_TEXT: Record<string, string> = {
  auspicious: '吉',
  inauspicious: '凶',
  neutral: '平',
};

function Chips({ label, items, color }: { label: string; items: string[]; color: string }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="text-[11px] text-slate-500 shrink-0">{label}</span>
      {items.map((s) => (
        <span key={s} className={`text-[11px] font-bold px-1.5 py-0.5 rounded border ${color}`}>{s}</span>
      ))}
    </div>
  );
}

export function ZiweiTransitOverlayCard({
  transit, palaces,
}: { transit: { liunianOverlay?: never; liuyueOverlay?: never; liunianLiuYao?: Record<string, number> } & Record<string, unknown> | undefined; palaces: PalaceLike[] }) {
  const t = transit as Record<string, unknown> | undefined;
  const lian = describeTransitOverlay(t?.liunianOverlay as never, palaces);
  const yue = describeTransitOverlay(t?.liuyueOverlay as never, palaces);
  const liuyao = liuYaoRows(t?.liunianLiuYao as Record<string, number> | undefined, palaces);
  if (!lian && !yue && liuyao.length === 0) return null;

  const block = (title: string, d: ReturnType<typeof describeTransitOverlay>) => {
    if (!d) return null;
    const assessCls = ASSESS_COLOR[String(d.assessment ?? 'neutral')] ?? ASSESS_COLOR.neutral;
    return (
      <div className="rounded-md border border-slate-800/60 bg-slate-950/30 px-2 py-1.5">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[10px] font-bold text-violet-300">{title}</span>
          <span className={`text-[11px] px-1.5 py-0.5 rounded border ${assessCls}`}>
            {ASSESS_TEXT[String(d.assessment ?? 'neutral')] ?? '平'}
          </span>
          <span className="text-[11px] text-slate-500 font-mono">
            {d.layers.map((l) => `${l.label}·${l.palaceName}`).join(' → ')}
          </span>
        </div>
        {d.hasStars ? (
          <div className="flex flex-col gap-0.5">
            <Chips label="主星" items={d.chips.main} color="text-violet-300 border-violet-500/30 bg-violet-500/10" />
            <Chips label="辅星" items={d.chips.aux} color="text-sky-300 border-sky-500/30 bg-sky-500/10" />
            <Chips label="煞星" items={d.chips.sha} color="text-rose-300 border-rose-500/30 bg-rose-500/10" />
            <Chips label="四化" items={d.chips.sihua} color="text-amber-300 border-amber-500/30 bg-amber-500/10" />
          </div>
        ) : (
          <p className="text-[11px] text-slate-500">该宫无合并星曜（空宫）</p>
        )}
        {d.description && <p className="text-[10px] text-slate-400 leading-relaxed mt-1">{d.description}</p>}
      </div>
    );
  };

  return (
    <Card size="sm" className="bg-violet-400/[0.03] ring-violet-400/15" >
      <CardContent className="flex flex-col gap-2">
        <h4 className="text-xs font-bold text-violet-400">🎯 流年叠宫 · 三盘叠加（本命 / 大限 / 流年）</h4>
        <div data-testid="ziwei_transit_overlay" className="flex flex-col gap-1.5">
          {block('流年', lian)}
          {block('流月', yue)}
        </div>
        {liuyao.length > 0 && (
          <div className="border-t border-slate-800/60 pt-1.5">
            <div className="text-[11px] text-slate-500 mb-1">流曜落宫（流年）</div>
            <div data-testid="ziwei_liuyao" className="flex flex-wrap gap-x-3 gap-y-0.5">
              {liuyao.map((r) => (
                <span key={r.key} className="text-[11px] text-slate-400">
                  <span className="text-slate-500">{r.label}</span> {r.palace}
                </span>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ZiweiTwelveGodCard({ transit, palaces }: { transit: Record<string, unknown> | undefined; palaces: PalaceLike[] }) {
  const groups = twelveGodRows(transit, palaces);
  if (groups.length === 0) return null;
  return (
    <Card size="sm" className="bg-slate-500/[0.03] ring-slate-500/15">
      <CardContent className="flex flex-col gap-1.5">
        <h4 className="text-xs font-bold text-slate-300">📜 流年十二神落宫（博士 / 岁前 / 将前）</h4>
        <div data-testid="ziwei_twelve_gods" className="flex flex-col gap-1">
          {groups.map((g) => (
            <div key={g.key} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-[11px] text-slate-500 shrink-0 w-16">{g.label}</span>
              {g.rows.map((r) => (
                <span key={r.god} className="text-[11px] text-slate-400">
                  {r.god}@{r.palace.split('（')[0]}
                </span>
              ))}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function ZiweiBorrowStarCard({ borrow }: { borrow: unknown }) {
  const d = describeBorrowStar(borrow);
  if (!d || d.emptyPalaceCount === 0) return null;
  return (
    <Card size="sm" className="bg-sky-500/[0.03] ring-sky-500/15">
      <CardContent className="flex flex-col gap-1.5">
        <h4 className="text-xs font-bold text-sky-300">
          🪞 借星安宫 · 空宫 {d.emptyPalaceCount} 个（借对宫星曜，力量按比例折减）
        </h4>
        {/* B5638：展开推导口径 —— 借的是"对宫"（相差 6 宫），亮度按对宫、力量按比例折减 */}
        <div className="text-[10px] text-slate-500 leading-tight">
          推导：本宫无主星 ⇒ 取<b>对宫</b>（相差 6 宫）主星安入本宫；亮度沿用对宫，力量按折减系数计入（主星 70%、杂曜 60%）。
        </div>
        <div data-testid="ziwei_borrow_star" className="flex flex-col gap-1">
          {d.list.map((p) => (
            <div key={`${p.palaceName}-${p.duigongName}`} className="text-[10px] text-slate-400">
              <span className="text-slate-300 font-semibold">{p.palaceName}</span>
              <span className="text-slate-600"> ← 借 </span>
              <span className="text-sky-300">{p.duigongName}</span>
              <span className="text-slate-600">：</span>
              {p.stars.length
                ? p.stars.map((s) => `${s.name}${s.brightness ? `[${s.brightness}]` : ''}${s.powerRatio != null ? `（力量 ${Math.round(s.powerRatio * 100)}%）` : ''}`).join('、')
                : '无'}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
