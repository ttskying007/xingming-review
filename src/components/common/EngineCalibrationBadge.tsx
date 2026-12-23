/**
 * 引擎校准溯源徽章（B405-B408 前端同步组件）
 *
 * 展示当前引擎批次的校准状态：历算框架锚点 + 外部验证来源。
 * 数据从 chart 推导（不引入新状态）：B405 升度修复后命度宿由 of-date 框架解算，
 * 徽章标注「天文框架已校准」及版本锚，让前端用户可感知后端修复进度。
 */
import React from "react";
import { BadgeCheck } from "lucide-react";

interface EngineCalibrationBadgeProps {
  /** 引擎版本锚（如 "B407"） */
  version?: string;
  /** 校准说明（tooltip / 展开文案） */
  detail?: string;
}

const DEFAULT_DETAIL =
  "历算框架已校准：升度标准式（B405）、宿度框架 Spica of-date（B396）、" +
  "ΔT 分段（B401/B403）、节气隐式 TT（B402）、行星黄经 Meeus/HORIZONS 锚（B400/B401）。" +
  "★B408：紫气起点重锚 183.75°（《张果星宗》白布政双案「气在斗」文献内标定，" +
  "双案交叠窗 [174.56,192.93] 中点）。" +
  "外部验证：《张果星宗》命例对拍（B407/B408）、HORIZONS 21 锚、三神数交付包。";

export default function EngineCalibrationBadge({
  version = "B408",
  detail = DEFAULT_DETAIL,
}: EngineCalibrationBadgeProps) {
  const [open, setOpen] = React.useState(false);
  return (
    <span className="inline-flex items-center gap-1 align-middle">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 rounded-full border border-emerald-800/50 bg-emerald-950/30 px-2 py-0.5 text-[11px] text-emerald-400/90 hover:bg-emerald-950/50 transition-colors"
        title="引擎校准状态"
      >
        <BadgeCheck className="w-3 h-3" />
        引擎校准 {version}
      </button>
      {open && (
        <span className="absolute z-30 mt-6 max-w-md rounded-lg border border-[#222244] bg-[#0d0d1a] p-3 text-[10px] leading-relaxed text-slate-400 shadow-xl">
          {detail}
        </span>
      )}
    </span>
  );
}
