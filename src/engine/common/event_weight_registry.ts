/**
 * B3973：跨体系「事件基权重」的未登记类型登记表。
 *
 * 铁板/邵子/皇极各自维护一份 `EVENT_BASE_WEIGHT`（只覆盖本体系能推出的事件类型）。
 * 旧写法在缺项时兜 `0.28 / 0.26` —— 一个"中等偏高"的概率，会让**漏登记的类型照样产出事件窗**，
 * 而报告上看不出这条没有依据。现在缺项一律**跳过并登记**，由这里汇总被跳过的类型。
 *
 * 注意：这不是"运行时全局单例"意义上的状态机，只是给人/探针看的一张清单；
 * 若上游打标规则新增类型而忘了在相应体系登记权重，这张表会立刻非空。
 */
const skips = new Set<string>();

/** 记录一个因"本体系未登记权重"而被跳过的事件类型 */
export function noteUnregisteredEventType(system: string, eventType: string): void {
  skips.add(`${system}:${eventType}`);
}

/** 读取（并可选清空）跳过清单，供自证/探针使用 */
export function unregisteredEventTypeSkips(system?: string): string[] {
  const all = [...skips];
  return system ? all.filter((s) => s.startsWith(`${system}:`)) : all;
}

/** 测试用：清空登记 */
export function resetUnregisteredEventTypeSkips(): void {
  skips.clear();
}
