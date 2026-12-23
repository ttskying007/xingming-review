/**
 * B2734 永久锁：岁运通关引动前端接线（B2733 差距③闭环）
 *
 * B2733 实装 analyzeYongShenYearly.tongguanActivation（引擎出口），本批在 BaziPanel
 * YongShenDimsSection 逐年演算行接线：
 *   ①摘要行徽章「通{五行}」（amber 色调，title=完整 note）；
 *   ②详情区「通关引动」详述块（note 全文）。
 * 源码锚定（B936 模式）：字段消费覆盖率——零引用即失败（防止「算了不显示」断链再生）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readSrc = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('B2734: 通关引动前端接线', () => {
  const s = readSrc('src/components/panels/BaziPanel.tsx');

  it('锁1：摘要行徽章——tongguanActivation 消费（通{五行}+title=note）', () => {
    expect(s).toContain('{/* B2733：岁运通关引动徽章 */}');
    expect(s).toContain('r.tongguanActivation && (');
    expect(s).toContain('通{r.tongguanActivation.tongguanElement}');
    expect(s).toContain('title={r.tongguanActivation.note}');
  });

  it('锁2：详情区详述块——通关引动 note 全文渲染', () => {
    expect(s).toContain('B2733：岁运通关引动详述（滴天髓·通关章任氏曰）');
    expect(s).toContain('<div className="font-bold text-amber-400">通关引动</div>');
    expect(s).toContain('{r.tongguanActivation.note}</div>');
  });

  it('锁3：引擎出口字段在——tongguanActivation 单源（analyzeYongShenYearly）', () => {
    const eng = readSrc('src/engine/bazi/bazi_yongshen.ts');
    expect(eng).toContain('tongguanActivation?: {');
    expect(eng).toContain('tenGod, shenshaActive, tongguanActivation }');
  });

  it('锁4：消费覆盖率——BaziPanel 全文件 tongguanActivation 引用≥3（徽章+详述+条件）', () => {
    const count = (s.match(/tongguanActivation/g) || []).length;
    expect(count, `BaziPanel 应有≥3 处 tongguanActivation 引用，实际 ${count}`).toBeGreaterThanOrEqual(3);
  });
});
