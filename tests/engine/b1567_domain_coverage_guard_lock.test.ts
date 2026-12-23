import { describe, it, expect } from 'vitest';
import { ALL_SCORABLE_RULES } from '../../src/engine/rule_base';
import { DOMAIN_ALIAS } from '../../src/engine/rule_executor';
import { PALACE_NAMES } from '../../src/engine/palace_config';

/**
 * B1567 锁：域词→宫名映射全覆盖守护。
 * 背景：B1564 修复 9 组领域词别名后，B1567 全量扫描 ALL_SCORABLE_RULES 全部
 * conditionSchema.domain 值（含管道复合），确认无残留永假：
 *  - 「奴仆」22 条为合法宫名键（palace_config.ts PALACE_NAMES），非缺陷；
 *  - DOM_433-436 空 domain 走 tai_sui_clash_natal_body_life 等命宫/限级专属 check，不依赖 domain。
 * 本锁防未来新增规则再引入未映射领域词（否则 annual_trigger/house_domain 静默永假）。
 */

const VALID_DOMAIN_TOKENS = new Set<string>([...PALACE_NAMES]);

function collectDomains(obj: unknown, out: string[]): void {
  if (!obj || typeof obj !== 'object') return;
  const rec = obj as Record<string, unknown>;
  if (typeof rec.domain === 'string') out.push(rec.domain);
  for (const v of Object.values(rec)) {
    if (v && typeof v === 'object') collectDomains(v, out);
  }
}

describe('b1567 域词全覆盖守护', () => {
  it('锁1：每条规则的 domain 值要么为合法宫名/别名映射，要么为空且配专属 check', () => {
    const bad: string[] = [];
    for (const r of ALL_SCORABLE_RULES) {
      const anyR = r as unknown as { ruleId: string; conditionSchema?: Record<string, unknown> };
      const cs = anyR.conditionSchema;
      if (!cs || typeof cs !== 'object') continue;
      const doms: string[] = [];
      collectDomains(cs, doms);
      for (const d of doms) {
        if (d === '') {
          // 空 domain 必须有非 domain 依赖的专属 check（命宫/身宫/限级）
          const check = typeof cs.check === 'string' ? cs.check : '';
          if (!check || ['tai_sui_in_domain', 'malefic_in_domain', 'benefic_in_domain', 'star_in_domain', 'ruler_in_domain'].includes(check)) {
            bad.push(`${anyR.ruleId}: 空 domain 无专属 check`);
          }
          continue;
        }
        for (const p of d.split('|')) {
          const t = p.trim();
          if (!VALID_DOMAIN_TOKENS.has(t) && !DOMAIN_ALIAS[t]) {
            bad.push(`${anyR.ruleId}: 未映射域词「${d}」`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('锁2：奴仆为合法宫名（B1567 扫描误报更正）', () => {
    expect(PALACE_NAMES).toContain('奴仆');
  });

  it('锁3：历史领域词全部在 DOMAIN_ALIAS 内', () => {
    for (const t of ['子女', '财运', '财富', '健康', '婚姻', '官运', '事业', '家庭', '父母']) {
      expect(DOMAIN_ALIAS[t], `缺别名 ${t}`).toBeTruthy();
    }
  });

  it('锁4：别名映射目标均为合法宫名键', () => {
    for (const target of Object.values(DOMAIN_ALIAS)) {
      for (const t of target.split('|')) {
        expect(VALID_DOMAIN_TOKENS.has(t.trim()), `别名目标「${target}」非宫名`).toBe(true);
      }
    }
  });
});
