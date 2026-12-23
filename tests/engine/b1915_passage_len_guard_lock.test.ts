/**
 * B1915 锁：bazi_source_passages text 长度上限对拍回归防线
 *
 * 背景（B1907 事故 + B1915 复查）：
 * - bazi_source_passages.ts 432 条 verified_original 曾出现 4 条超长 text
 *   （整段书页/网页尾巴被整段拼接进来：BSYB_003 843 字、BWYB_013 686 字、
 *   BWYB_014 614 字、BYZDJ_041 2351 字——末尾混入「txt 版本目录 > 易藏 >
 *   术数daizhige.org」「标题：玉照定真经(简)…ctp:」等非正文内容）。
 * - B1907 已恢复 47 条被污染短句；B1915 将剩余 4 条超长 text 按语料逐字
 *   短句切分（三命通会 L6544 四言弃命段 / L6549·L6552 五言独步句 /
 *   yuzhao_dingzhen 干伤·音损两正句），对拍锁 1/1 保持绿。
 * - 本锁固化「text 长度上限」防线：verified_original 条文 text 不得超过
 *   500 字（古籍单条条文/歌诀单段正常长度 p99 远低于此），防同类整段
 *   拼接事故复发。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const src = readFileSync('src/engine/bazi/bazi_source_passages.ts', 'utf-8');

function extractTexts(s: string): string[] {
  const re = new RegExp("text: '((?:[^'\\\\]|\\\\.)*)'", 'g');
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) out.push(m[1]);
  return out;
}

describe('B1915 条文长度上限防线', () => {
  it('1.1 432 条 text 全部 ≤500 字（防整段书页/网页尾巴拼接复发）', () => {
    const texts = extractTexts(src);
    expect(texts.length).toBe(432);
    const over = texts.filter((t) => t.length > 500);
    expect(over).toEqual([]);
  });

  it('1.2 无非正文残留：text 内不得含网页尾巴/版本目录特征串', () => {
    for (const marker of ['daizhige.org', '标题：', 'txt 版本目录', 'github]', 'ctp:']) {
      expect(src.includes(marker)).toBe(false);
    }
  });

  it('1.3 B1915 四条修复实例语料逐字锚点', () => {
    expect(src).toContain("text: '弃命就财　须要防财　弃命从煞　须要防煞从财忌煞　从煞喜财　防逢根气　防损无猜此法元元　识得神仙　学者实授　千金莫传'");
    expect(src).toContain("text: '甲乙生居卯　　金多返吉祥　　不宜重见煞火地得衣粮'");
    expect(src).toContain("text: '隂日朝阳格　　无根月建辰　　西方还有贵干怕火来侵'");
    expect(src).toContain("text: '干伤定头面之灾【日时尅嵗干者主头面之损耳】音损者四肢为患【纳音日时尅嵗音者主身及四肢不全之患耳】'");
  });
});
