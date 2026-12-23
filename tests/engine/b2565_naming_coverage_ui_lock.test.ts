/**
 * B2565 锁：姓名学候选五行补缺/格局引用 UI 出口补齐（⑥缺口·差集第 9 轮）
 *
 * ⑥数据完整性（差集扫描第 9 轮·六爻/姓名族）：
 *   NamingCandidate.wuxingCoverage（五行补缺情况）与 patternNote（格局引用）
 *   引擎产、NamingTab 候选卡零消费——候选名补了什么五行、合了什么格局不可见。
 *
 * 同轮定性（诚实登记）：CharYXY/CharInfo.shengmu/yunmu 为音韵数据库内部字段
 * （yinxingyi_data 静态表），非运行时输出，不适用显示缺口。
 *
 * 锁：①UI 消费+B2565 锚；②引擎结构存续；③静态表定性锚（shengmu 属数据层）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2565 姓名学 UI 出口锁', () => {
  it('UI 消费在位：五行补缺+格局引用+B2565 锚', () => {
    const ui = read('src/components/panels/name/NamingTab.tsx');
    expect(ui).toContain('cand.wuxingCoverage');
    expect(ui).toContain('cand.patternNote');
    expect(ui).toContain('B2565');
  });

  it('引擎结构存续：NamingCandidate 字段不回退', () => {
    const eng = read('src/engine/name/bazi_naming_engine.ts');
    expect(eng).toContain('wuxingCoverage: string[]');
    expect(eng).toContain('patternNote: string');
  });

  it('音韵数据层定性锚：CharInfo.shengmu/yunmu 属静态数据表', () => {
    const data = read('src/engine/name/yinxingyi_data.ts');
    expect(data).toContain('shengmu');
    expect(data).toContain('yunmu');
  });
});
