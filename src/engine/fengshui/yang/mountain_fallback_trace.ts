/**
 * B3860 — 山名/卦名「查表兜底」的统一留痕（B3858/B3859 普查的第三批）
 *
 * 背景：`TBL[sitting] || '阳'` / `[facing] || '南'` / `[doorMountain] ?? '土'` 这类兜底
 * 会**静默把一个不认识的坐向/门山当成默认值**，而它们直接参与
 * 「净阴净阳」「峦头坐向」「门主灶五行」这类判定 —— 报告照出、结论照给，没有任何痕迹。
 *
 * 与 B3857/B3858/B3859 的区别：那几批各自在自己文件里加了数组，**越加越散**；
 * 这里统一收进一个模块（单一痕迹出口），`--gate` 只需认一个标记 `B3860 留痕`。
 *
 * B5619：新增 `'gua'` 类 —— 「山名 → 卦名」兜底（`MOUNTAIN_TO_GUA[x] || '坎'`）是**最危险的一种**：
 * 它会整盘换卦（八星/九宫/游年全偏），且 B3859/B5615–B5618 四批都栽在这里。
 */
export interface MountainFallbackTrace {
  kind: 'yinyang' | 'dir' | 'element' | 'sanyuan' | 'gua';
  key: string;
  fallback: string;
}

/** 进程内累计（自证/探针/审计可读；不带任何用户隐私，只有山名与默认值） */
export const mountainFallbackTraces: MountainFallbackTrace[] = [];

/** 记录一次兜底并返回默认值（调用点写成 `TBL[k] ?? traceMountainFallback(...)`） */
export function traceMountainFallback(
  kind: MountainFallbackTrace['kind'],
  key: unknown,
  fallback: string,
): string {
  // 只保留最近 50 条：诊断够用，且不随长跑进程无限增长
  if (mountainFallbackTraces.length >= 50) mountainFallbackTraces.shift();
  mountainFallbackTraces.push({ kind, key: String(key), fallback });
  return fallback;
}
