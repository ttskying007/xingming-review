import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * B2650 女命骨髓赋前端消费位锁（B2648 差距②闭环）
 *
 * ZiweiPanel 古籍断语折叠面板新增 ziweiNvmingGusui 展示块：
 * summary 标题行 + 吉凶双色点（verdict）+ 星曜/位置括注 + 诚实化脚注。
 */

describe('B2650 女命骨髓赋 ZiweiPanel 消费位', () => {
  const src = readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf-8').replace(/\r\n/g, '\n');

  it('锁1 条件渲染含 ziweiNvmingGusui 且展示 hits+summary', () => {
    // 折叠面板总开关条件含新字段
    expect(src).toContain('report.ziweiNvmingGusui || report.ziweiNanmingJue) && ('); // B2672 链尾追加后锚
    // hits 判空+summary 标题
    expect(src).toContain('report.ziweiNvmingGusui && report.ziweiNvmingGusui.hits?.length > 0');
    expect(src).toContain('{report.ziweiNvmingGusui.summary}');
    expect(src).toContain('女命骨髓赋');
  });

  it('锁2 吉凶语义渲染：verdict 双色点+星曜/位置括注+诚实化脚注', () => {
    expect(src).toContain("h.verdict === '吉' ? 'bg-emerald-400' : 'bg-rose-400'");
    expect(src).toContain('{h.stars.join(');
    expect(src).toContain('{h.where}');
    // 古籍语境诚实标注（防断语被误读为现代结论）
    expect(src).toContain('古籍原文语境（明代伦理观），仅作赋文注记参考');
    // 截断保护 10 条
    expect(src).toContain('.hits.slice(0, 10)');
  });

  it('锁3 引擎侧字段名一致（hits/verdict/quote/stars/where/summary 与 ziwei_nvming_gusui 类型对齐）', () => {
    const eng = readFileSync('src/engine/ziwei/ziwei_nvming_gusui.ts', 'utf-8').replace(/\r\n/g, '\n');
    for (const field of ['hits: NvmingGusuiHit[]', 'quote: string', 'stars: string[]', 'where: string', 'verdict: "吉" | "凶"']) {
      expect(eng.includes(field), `字段缺失：${field}`).toBe(true);
    }
    // summary 由 runner 扩展 & { summary: string } 提供（runner 侧锁在 b2648 锁7）
    expect(eng).toContain('export function nvmingGusuiSummary');
  });
});
