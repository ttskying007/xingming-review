import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3373 — 紫微释义补语证·第五批（七格）
 * 金灿光辉 / 月生沧海 / 禄马佩印 / 丹墀桂墀 / 财官双美 / 天乙拱命 / 君臣庆会
 * 「文星拱命」三库无「拱命」直句（仅「昌曲交会」「左右昌曲入庙拱照」）→ 本批不补，登记待裁定。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const names = ['金灿光辉', '月生沧海', '禄马佩印', '丹墀桂墀', '财官双美', '天乙拱命', '君臣庆会'];
const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;

describe('B3373 释义补语证·第五批', () => {
  it('锁1：七条语料锚在库', () => {
    for (const q of [
      '金灿光辉 太阳单守',
      '月生沧海 月在子宫守',
      '禄马佩印 马前有禄印',
      '丹墀桂墀早遂青云之志',
      '宫安命，财官双美，福非小可',
      '天乙贵人众所钦',
      '君臣庆会，材擅经邦',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：七格释义含「语证」，既有判义注记保留（按**内容**锁，不按批次号）', () => {
    for (const n of names) expect(byName(n).interpretation, n).toContain('语证');
    /**
     * B5303 —— 原锁断言 `toContain('B2974')`：那是**内部批次号**，B5266 已把 UI 可见正文里的
     * 批次号清零（`probe_b5266_page_batch_ids` 7 面板 0 处）。锁若继续要求它，等于要缺陷回来。
     * ⇒ 改锁 B2974 那条注记的**实质内容**：月生沧海的「月朗天门」别名考、禄马佩印的「安星几何定谳」。
     */
    expect(byName('月生沧海').interpretation).toContain('月朗天门');
    expect(byName('禄马佩印').interpretation).toContain('安星几何定谳');
    // 反证：UI 可见释义里不许再出现内部批次号
    for (const n of names) expect(byName(n).interpretation, n).not.toMatch(/B\d{3,5}/);
  });

  it('锁3：文星拱命无直句 → 不得补入伪语证', () => {
    expect(corpus.includes('文星拱命')).toBe(false);
    const p = ZIWEI_PATTERNS.find((x) => x.name === '文星拱命');
    if (p) expect(p.interpretation).not.toContain('语证');
  });
});
