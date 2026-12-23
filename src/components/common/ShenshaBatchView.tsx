/**
 * 神煞群批视图（Shensha Batch View）
 *
 * 将 301 神煞库命中结果按 吉神/凶煞/婚恋/子息/中性 分组渲染，
 * 组内按 |score| 降序（优先级排序），可显示：
 *   - 净得分判定徽章 + 一句话应事描述
 *   - 关键吉凶神（知识层：强度等级 / 应事领域 / 五行 / 六亲）
 *   - 化解分析（凶煞 × 制化吉神是否在场；无制化则明示「无解需注意」）
 *   - 吉凶转化说明（吉变凶 / 凶被制化）
 * 数据来自 shensha_batch.ts 的 buildShenshaBatch（纯函数）+ shensha_knowledge.ts。
 */

import { useMemo } from "react";
import type { ShenshaResult } from "../../engine/bazi/shensha_calc.ts";
import {
  buildShenshaBatch,
  SHENSHA_GROUP_LABEL,
  SHENSHA_GROUP_ORDER,
} from "../../engine/bazi/shensha_batch.ts";
import type { ShenshaVerdict } from "../../engine/bazi/shensha_batch.ts";
import { SHENSHA_CATEGORY_COLORS } from "../BaziRelationGraphViews.tsx";

// ── 判定等级配色 ─────────────────────────────────────────────────────────────

const VERDICT_COLORS: Record<ShenshaVerdict["level"], string> = {
  大吉: "#22c55e",
  吉: "#4ade80",
  小吉: "#a3e635",
  平: "#9ca3af",
  小凶: "#fbbf24",
  凶: "#f87171",
  大凶: "#ef4444",
};

/** 强度等级颜色（强=满格亮色 / 中=半格 / 弱=暗格） */
const STRENGTH_COLOR: Record<string, string> = {
  强: "#22c55e",
  中: "#f59e0b",
  弱: "#64748b",
};

/** 单个神煞 chip（301 库分类配色 + 知识层悬浮说明：强度/领域/五行/六亲/化解） */
function ShenshaChip({ s }: { s: ShenshaResult & { knowledge?: { strength?: string; domains?: string[]; wuxing?: string[]; liuqin?: string[]; resolveNote?: string; transform?: string } } }) {
  const c = SHENSHA_CATEGORY_COLORS[s.category] ?? "#94a3b8";
  const k = s.knowledge;
  const strength = k?.strength;
  const tip = [
    s.name,
    k?.domains?.length ? `应事：${k.domains.join("、")}` : "",
    k?.wuxing?.length ? `五行：${k.wuxing.join("、")}` : "",
    k?.liuqin?.length ? `六亲：${k.liuqin.join("、")}` : "",
    k?.resolveNote ? `化解：${k.resolveNote}` : "",
    k?.transform ? `转化：${k.transform}` : "",
  ].filter(Boolean).join("\n");
  return (
    <span
      className="text-[11px] px-1.5 py-0.5 rounded font-sans inline-flex items-center gap-1"
      style={{ backgroundColor: `${c}1c`, border: `1px solid ${c}4d`, color: c }}
      title={tip || undefined}
    >
      {strength && (
        <span
          className="w-1.5 h-1.5 rounded-full inline-block shrink-0"
          style={{ backgroundColor: STRENGTH_COLOR[strength] ?? c, boxShadow: `0 0 3px ${STRENGTH_COLOR[strength] ?? c}` }}
          title={`强度：${strength}`}
        />
      )}
      {s.name}
    </span>
  );
}

/** 净得分判定徽章 */
export function ShenshaVerdictBadge({
  verdict,
  netScore,
}: {
  verdict: ShenshaVerdict;
  netScore: number;
}) {
  const c = VERDICT_COLORS[verdict.level] ?? "#94a3b8";
  return (
    <span
      className="text-[10px] px-1.5 py-0.5 rounded font-bold inline-flex items-center gap-1"
      style={{ backgroundColor: `${c}1f`, border: `1px solid ${c}55`, color: c }}
      title={`净得分 ${netScore}：${verdict.desc}`}
    >
      {verdict.level}
      <span className="opacity-80 font-mono font-normal">
        {netScore >= 0 ? `+${netScore}` : netScore}
      </span>
    </span>
  );
}

/** 领域小标签 */
function DomainChip({ d }: { d: string }) {
  return (
    <span className="text-[11px] px-1 py-0.5 rounded border border-slate-700 bg-slate-800/40 text-slate-300">
      {d}
    </span>
  );
}

// ── 群批视图 ─────────────────────────────────────────────────────────────────

interface ShenshaBatchViewProps {
  hits: ShenshaResult[];
  /** 显示净得分判定徽章（默认 false） */
  showVerdict?: boolean;
  /** 显示一句话判定描述（默认 false） */
  showDesc?: boolean;
  /** 紧凑模式：每组最多 maxPerGroup 个，超出 +N 收尾（默认 false=全量） */
  compact?: boolean;
  /** 每组最大显示数（compact 时生效，默认 2） */
  maxPerGroup?: number;
}

export default function ShenshaBatchView({
  hits,
  showVerdict = false,
  showDesc = false,
  compact = false,
  maxPerGroup = 2,
}: ShenshaBatchViewProps) {
  const batch = useMemo(() => buildShenshaBatch(hits ?? []), [hits]);
  if (batch.total === 0) return null;

  const max = compact ? Math.max(1, maxPerGroup) : Number.MAX_SAFE_INTEGER;
  const v = batch.verdict;
  const vDomains = v.domains ?? [];
  const vWuxing = v.wuxing ?? [];
  const vLiuqin = v.liuqin ?? [];

  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      <div className="flex flex-wrap items-center gap-1">
        {showVerdict && (
          <ShenshaVerdictBadge verdict={v} netScore={batch.netScore} />
        )}
        {SHENSHA_GROUP_ORDER.map((key) => {
          const list = batch.groups[key];
          if (!list || list.length === 0) return null;
          const shown = list.slice(0, max);
          const rest = list.length - shown.length;
          const labelColor = SHENSHA_CATEGORY_COLORS[key] ?? "#94a3b8";
          return (
            <span
              key={key}
              className="flex items-center gap-1 rounded bg-slate-900/40 border border-slate-800 px-1 py-0.5"
            >
              <span
                className="text-[11px] font-bold flex-shrink-0"
                style={{ color: labelColor }}
              >
                {SHENSHA_GROUP_LABEL[key]}{list.length}
              </span>
              {shown.map((s) => (
                <ShenshaChip key={s.id} s={s} />
              ))}
              {rest > 0 && (
                <span className="text-[10px] text-slate-500 font-mono">+{rest}</span>
              )}
            </span>
          );
        })}
      </div>

      {showDesc && (
        <div
          className="flex flex-col gap-1 mt-0.5"
        >
          {/* 一句话判定 + 得分 */}
          <div
            className="text-[10px] leading-relaxed"
            style={{ color: VERDICT_COLORS[v.level] ?? "#94a3b8" }}
          >
            {v.desc}（吉{batch.jiScore}·凶{batch.xiongScore}）
          </div>

          {/* 关键吉凶神 + 强度 + 应事领域 */}
          {(v.keyJi?.length || v.keyXiong?.length) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-slate-400">
              {v.keyJi && v.keyJi.length > 0 && (
                <span className="flex items-center gap-1">
                  <span className="text-emerald-400 font-medium">吉神主力：</span>
                  {v.keyJi.map((s) => (
                    <span key={s.id} className="flex items-center gap-0.5">
                      <span className="text-emerald-300">{s.name}</span>
                      <span className="font-mono text-emerald-500/70">{s.knowledge?.strength ?? ""}</span>
                    </span>
                  ))}
                </span>
              )}
              {v.keyXiong && v.keyXiong.length > 0 && (
                <span className="flex items-center gap-1">
                  <span className="text-rose-400 font-medium">凶煞主力：</span>
                  {v.keyXiong.map((s) => (
                    <span key={s.id} className="flex items-center gap-0.5">
                      <span className="text-rose-300">{s.name}</span>
                      <span className="font-mono text-rose-500/70">{s.knowledge?.strength ?? ""}</span>
                    </span>
                  ))}
                </span>
              )}
            </div>
          )}

          {/* 应事领域 / 五行 / 六亲 */}
          {(vDomains.length || vWuxing.length || vLiuqin.length) && (
            <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
              {vDomains.length > 0 && (
                <span className="flex items-center gap-1">
                  <span className="text-slate-500">应事：</span>
                  {vDomains.map((d) => <DomainChip key={d} d={d} />)}
                </span>
              )}
              {vWuxing.length > 0 && (
                <span className="flex items-center gap-1">
                  <span className="text-slate-500">五行：</span>
                  {vWuxing.map((w) => <span key={w} className="text-slate-300">{w}</span>)}
                </span>
              )}
              {vLiuqin.length > 0 && (
                <span className="flex items-center gap-1">
                  <span className="text-slate-500">六亲：</span>
                  {vLiuqin.map((l) => <span key={l} className="text-slate-300">{l}</span>)}
                </span>
              )}
            </div>
          )}

          {/* 化解分析 */}
          {v.resolveText && (
            <div className="text-[10px] leading-relaxed text-emerald-300/90">
              化解：{v.resolveText}
            </div>
          )}

          {/* 吉凶转化 */}
          {v.transformText && v.transformText.length > 0 && (
            <div className="flex flex-col gap-0.5 text-[10px] leading-relaxed text-amber-300/90">
              {v.transformText.map((t, i) => (
                <span key={i}>转化：{t}</span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
