/**
 * 生肖年份纯工具（B2985 从 fengshui/yang/family_events.ts 抽离）
 *
 * 由来：family_events 静态引 riri_feixing→luopan_engine、residential_layout_engine 类型链，
 * 被 manualChunks 归入 engine-fengshui 大 chunk（1668KB）。FamilyMemberInput/YangInputPanel
 * 等轻 UI 只需生肖换算这一个纯函数，原 import 却把整个引擎 chunk 拖入面板首开关键路径。
 * 抽出后 UI 层零引擎依赖；family_events 保留原实现转发（引擎侧契约不变）。
 */

const ZODIACS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'] as const;

/** 公元年份 → 生肖（以立春前属相差异不在此处理，与 family_events 原口径一致） */
export function zodiacOfYear(year: number): string {
  return ZODIACS[((year - 4) % 12 + 12) % 12];
}
