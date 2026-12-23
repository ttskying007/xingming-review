/** B2462 锁：卒年红线「死亡禁输出」行为验证（A 方向·批算准确性体系边界）
 *
 * 背景（台账 B2462（一千零一十七），卒年红线抽查）：
 * - B1176「岁运并临」卒年判据标定阴性（16 并临年卒年命中 1/16）→ 不实装；
 *   B1178「天克地冲」卒年判据同样阴性不实装——卒年应期体系性缺位=诚实登记的设计决策。
 * - 红线口径（B1777 袁世凯锁4）：死亡/健康红线禁输出卒年死亡断言。
 * - 本锁三层验证红线「禁输出」不是注释而是行为：
 *   ①类型系统级：EventType 21 类型全集无 DEATH/寿元终局类型（无输出通道）；
 *   ②文本层：全事件规则库（career_wealth/health_risk/kinship/marriage + 月度引擎）
 *     无「卒/寿终/死亡」断言语义（HEALTH_EVENT 输出=风险/可能窗，非卒年断言）；
 *   ③运行时冒烟：毛泽东盘（1893-12-26 辰时惯例）卒年 1976 事件推理全年输出
 *     逐条检查 description 无死亡断言字样。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine';

const TYPE_SRC = readFileSync('src/engine/types.ts', 'utf-8');

const RULE_FILES = [
  'src/engine/bazi/event_rules_health_risk.ts',
  'src/engine/bazi/event_rules_career_wealth.ts',
  'src/engine/bazi/event_rules_kinship.ts',
  'src/engine/bazi/event_rules_marriage.ts',
  'src/engine/bazi/bazi_monthly_event_engine.ts',
];

/** 死亡断言语义字样（风险提示词「风险/意外/血光/手术」不在禁列——语义为可能性窗） */
const DEATH_ASSERTION_WORDS = ['寿终', '卒于', '毙命', '丧命', '身亡', 'death' /* 均以类型/描述双面锁 */];

describe('B2462 卒年红线「死亡禁输出」行为锁', () => {
  it('锁1 类型系统级：EventType 全集无死亡语义类型（无输出通道）', () => {
    const m = TYPE_SRC.match(/export type EventType =[\s\S]*?;/);
    expect(m).toBeTruthy();
    const block = m![0];
    for (const bad of ['DEATH', 'LIFESPAN', '寿元', '寿终']) {
      expect(block.includes(bad)).toBe(false);
    }
    // 21 类型基准锚（新增类型时须有意扩充本锁）
    const types = [...block.matchAll(/"([A-Z_]+)"/g)].map((x) => x[1]);
    expect(types.length).toBe(21);
    expect(types).toContain('HEALTH_EVENT');
  });

  it('锁2 文本层：全事件规则库无死亡断言语义', () => {
    for (const f of RULE_FILES) {
      const src = readFileSync(f, 'utf-8');
      for (const w of DEATH_ASSERTION_WORDS) {
        expect(src.includes(w), `${f} 含禁词 ${w}`).toBe(false);
      }
    }
    // HEALTH_EVENT 语义定位锚：病符/血刃规则描述为「风险」口径
    const health = readFileSync('src/engine/bazi/event_rules_health_risk.ts', 'utf-8');
    expect(health).toContain('风险');
  });

  it('锁3 运行时冒烟：毛泽东盘卒年 1976 全年事件输出无死亡断言', () => {
    const chart = calculateBazi('1893-12-26T08:00:00', 112.53, 27.91, 'Asia/Shanghai', 'male', false);
    const result = analyzeBaziMonthlyEvents({
      chart, birthYear: 1893, year: 1976, sex: 'male',
    });
    const descs: string[] = [];
    for (const m of result.months ?? []) {
      for (const e of m.events ?? []) descs.push(String(e.description ?? ''));
    }
    for (const [, win] of Object.entries(result.yearlyWindows ?? {})) {
      descs.push(String((win as { description?: string })?.description ?? ''));
    }
    expect(descs.length).toBeGreaterThan(0); // 卒年确有事件输出（健康/财官域），红线不是整年静默
    for (const d of descs) {
      for (const w of DEATH_ASSERTION_WORDS) {
        expect(d.includes(w), `卒年输出含禁词 ${w}: ${d.slice(0, 40)}`).toBe(false);
      }
    }
  });
});
