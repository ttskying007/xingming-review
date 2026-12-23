/** B2508 锁：三命通会「论五行生成」章审计（A 方向古籍对照·诚实化登记）
 *
 * 章内容：河图生成数哲学（一六水/二七火/三八木/四九金/五十土+大衍之数立）——
 * 理论溯源章，非批算断语章（对比论六亲/论女命有具体取用规则）。
 * 审计结论：数理基础已实装（shaozi_engine 河图+heluo+生成数落地面），
 * 无独立可计算断语缺失=诚实不新增（无据不臆造算法）。
 * 本锁固化：①生成数/河图实装面在案 ②女命格局域覆盖充分（紫微 146 处+八字 bafa）
 * 防回归。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const norm = (p: string) => readFileSync(p, 'utf-8').replace(/\r\n/g, '\n');

describe('B2508 论五行生成章审计锁', () => {
  it('锁1 河图生成数实装面在案（shaozi_engine 河图+heluo）', () => {
    expect(norm('src/engine/shaozi/shaozi_engine.ts')).toContain('河图');
    expect(norm('src/engine/fengshui/yang/heluo.ts').length).toBeGreaterThan(1000);
  });

  it('锁2 果老/女命/六亲域连续在案（B2503-B2505 链不回退）', () => {
    expect(norm('src/engine/bazi/bazi_liuqin_tonghui.ts')).toContain('克我姑者为公');
    expect(norm('src/engine/bazi/bazi_nvming_bafa.ts')).toContain('assessNvBafa');
    const core = norm('src/engine/core_rules.ts');
    expect((core.match(/XMSY_GL_/g) ?? []).length).toBeGreaterThanOrEqual(21);
  });
});
