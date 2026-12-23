/**
 * B3999/B4013 — 「未参与推演的模块」提示块。
 *
 * **放在 `ui/` 而不是 `report/`**（B4013）：`report/` 目录归 `report-components` chunk，
 * 而首屏 `OverviewPanel` 是 eager —— 放那里会把整条引擎链（engine-bazi/shaozi/huangji + 条文数据）
 * 拖进 modulepreload，实测首屏 eager 集 0.68MB → **8.44MB**（b2969/b2970 双红）。
 *
 * 为什么要单独成件：这条信息属于**诚实化必需**（B3557：数据没丢必须包含用户看得见），
 * 而且必须能被**组件级渲染测试**直接验证（内联在 3000 行的 OverviewPanel 里，
 * 测试只能靠扫源码字符串 —— 那就看不到“内部精度泄漏到 UI”这类问题，B3856 教训）。
 */
import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { Card, CardContent } from './card.tsx';

export interface ModuleSkip {
  module: string;
  reason: string;
}

export default function ModuleSkipsNotice({ skips }: { skips?: ModuleSkip[] | null }) {
  if (!Array.isArray(skips) || skips.length === 0) return null;
  return (
    <Card
      size="sm"
      className="bg-amber-500/[0.05] ring-amber-500/25 text-[11px] text-amber-400"
      data-testid="module-skips"
    >
      <CardContent className="flex flex-col gap-1">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span className="font-semibold">
            本次有 {skips.length} 个模块未参与推演（其余结果不受影响）
          </span>
        </div>
        <ul className="ml-5 list-disc opacity-90 leading-relaxed">
          {skips.map((s) => (
            <li key={s.module}>
              <span className="font-medium">{s.module}</span>：{s.reason}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
