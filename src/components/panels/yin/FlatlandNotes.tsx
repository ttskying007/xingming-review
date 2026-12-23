/**
 * B4022 — 平洋龙法两项注记
 *
 * ① 「平中一突为穴星」（《葬书》「高一寸为山」）：平原里高出四周 1m 的台地/土墩 = 穴星候选；
 * ② 「平洋忌避」：水流直冲 / 低洼积水 / 风口等（对**当前穴点**计算）。
 *
 * 引擎侧两项原为零引用死代码（B4018 标 `@unwired`），B4022 接进 `results[0].details`。
 * 口径：**advisory-only 不计分** —— 30m DEM 在平原上 1m 微起伏接近噪声，加分等于把 DEM 噪声变成结论。
 * `demResolved=false` 时（分辨率 > 30m）文案要明确“仅供参考”，不能让读者以为结论同级。
 */
import React from 'react';

export interface FlatlandMoundData {
  count?: number;
  points?: { position?: [number, number]; elevation?: number; prominence?: number }[];
  note?: string;
  demResolved?: boolean;
}

export interface FlatlandPitfallsData {
  count?: number;
  items?: { type?: string; severity?: 'high' | 'medium' | 'low'; description?: string }[];
  note?: string;
}

const SEV_TONE: Record<string, string> = {
  high: 'text-rose-400',
  medium: 'text-amber-400',
  low: 'text-slate-400',
};

export function FlatlandMoundNote({ fm }: { fm?: FlatlandMoundData | null }) {
  if (!fm || typeof fm.count !== 'number') return null;
  return (
    <div className="text-[11px] mt-0.5" data-testid="flatland-mound-note">
      <span className={fm.demResolved === false ? 'text-slate-500' : 'text-sky-300/80'}>
        平中一突：{fm.count > 0 ? `检出 ${fm.count} 处微隆` : '未见高出四周 1m 的台地'}
        {fm.count > 0 && (fm.points ?? []).length > 0 && (
          <span className="text-slate-500">
            （最强 {Number((fm.points ?? [])[0]?.prominence ?? 0).toFixed(1)}m）
          </span>
        )}
      </span>
      <span className="text-slate-500"> · 仅注记不计分</span>
    </div>
  );
}

export function FlatlandPitfallsNote({ fp }: { fp?: FlatlandPitfallsData | null }) {
  if (!fp || typeof fp.count !== 'number') return null;
  if (fp.count === 0) {
    return (
      <div className="text-[11px] text-slate-500 mt-0.5" data-testid="flatland-pitfalls-note">
        平洋忌避：{fp.note || '未见明显忌避形态'}
      </div>
    );
  }
  const items = (fp.items ?? []).slice(0, 3);
  return (
    <div className="text-[11px] mt-0.5" data-testid="flatland-pitfalls-note">
      <span className="text-amber-300/80">平洋忌避：共 {fp.count} 项</span>
      {items.map((it, i) => (
        <span key={`${it?.type ?? i}`} className={`ml-1 ${SEV_TONE[it?.severity ?? 'low'] ?? 'text-slate-400'}`}>
          {it?.type ?? '未分类'}
          {it?.severity === 'high' ? '⚠' : ''}
        </span>
      ))}
      <span className="text-slate-500"> · 仅注记不计分，宜实地核验</span>
    </div>
  );
}

export default function FlatlandNotes({ fm, fp }: { fm?: FlatlandMoundData | null; fp?: FlatlandPitfallsData | null }) {
  return (
    <>
      <FlatlandMoundNote fm={fm} />
      <FlatlandPitfallsNote fp={fp} />
    </>
  );
}
