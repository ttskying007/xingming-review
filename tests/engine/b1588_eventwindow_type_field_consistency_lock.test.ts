/**
 * B1588 永久锁：EventWindow 事件类型字段单一来源一致性（防未来 .type 误用）
 *
 * 背景：B1587 对拍批中，摘要配方误记「yearlyWindows 类型取 w.type」——实测
 *   EventWindow 接口（src/engine/types.ts L546）唯一字段为 `eventType`，
 *   `w.type` 恒为 undefined。全生态扫描（src/ + tests/engine/ yearlyWindows
 *   消费者）确认零处裸 `.type` 误用，无需加 type 别名（单一来源原则，
 *   b1015/b1016 先例：多套同名实现/字段须收敛而非并存）。
 * 本锁防回归：①接口唯一字段；②src 消费链无 `.type` 误用。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';

const TYPES = readFileSync(resolve(__dirname, '../../src/engine/types.ts'), 'utf-8');

function collectTs(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) collectTs(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

describe('B1588 EventWindow eventType 字段单一来源一致性', () => {
  it('锁1 接口：EventWindow 定义 eventType，无 type 别名字段', () => {
    const iface = TYPES.slice(TYPES.indexOf('export interface EventWindow'));
    expect(iface).toMatch(/export interface EventWindow \{[\s\S]{0,40}eventType: EventType/);
    expect(iface).not.toMatch(/export interface EventWindow \{[\s\S]{0,200}\n  type\??:/);
  });

  it('锁2 消费链：src 中 yearlyWindows 消费无裸 .type 误用（b1587 教训）', () => {
    const files = collectTs(resolve(__dirname, '../../src'));
    const offenders: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, 'utf-8');
      if (!text.includes('yearlyWindows')) continue;
      // 检索 yearlyWindows 消费行后续 120 字符内的 .type 裸读（允许 .eventType / .types）
      const lines = text.split('\n');
      lines.forEach((ln, i) => {
        if (ln.includes('yearlyWindows') && /yearlyWindows[\s\S]{0,120}?\.type\b(?!Event)/.test(lines.slice(i, i + 4).join(' '))) {
          offenders.push(f.replace(/\\/g, '/'));
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});
