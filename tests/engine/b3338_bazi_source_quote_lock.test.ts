import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3338 — 八字格局库出处引文校勘（`bazi_patterns.ts`）
 *
 * 背景：沿用紫微 B3337 的「引号段语料核验」法审计 `bazi_patterns.ts` 的 `source` 字段，
 * 发现 4 条引文在原库中**无逐字出处**（其中飞天禄马格连「四日」都写错，属规则性错误）。
 *
 * 语证（docs/gj/txt）：
 *  - 《滴天髓·从象》「变者，必从五行之气势也，曰从财，曰从官杀，曰从食伤，曰从强，曰从弱，曰从势」
 *  - 《滴天髓》「金日，或方或局全，不杂火为从革」
 *  - 《三命通会》「此格惟有四日庚子壬子辛亥癸亥……又须月时或年与日同支方能并冲」
 *  - 《三命通会》「又有拱禄拱贵格宜细详之」
 *
 * 诚实登记：飞天禄马格原文另须「冬水纯阴、无财官、并冲」条件，引擎层仅按日柱判（已在 description 明示）。
 */

const DIR = join(__dirname, '../../docs/gj/txt');
const corpus = readdirSync(DIR)
  .filter((f) => f.endsWith('.txt'))
  .map((f) => readFileSync(join(DIR, f), 'utf8'))
  .join('');

const SRC = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_patterns.ts'), 'utf8');

describe('B3338 八字格局库 source 引文校勘', () => {
  it('锁1：四条新引文均在语料库逐字存在', () => {
    for (const q of [
      '变者，必从五行之气势也，曰从财，曰从官杀，曰从食伤，曰从强，曰从弱，曰从势',
      '金日，或方或局全，不杂火为从革',
      '此格惟有四日庚子壬子辛亥癸亥',
      '又须月时或年与日同支方能并冲',
      '又有拱禄拱贵格宜细详之',
    ]) {
      expect(corpus.includes(q), `语料应含「${q}」`).toBe(true);
    }
  });

  it('锁2：四条旧引文不再作为 source 引证（仅允许在 B3338 校勘附注中提及）', () => {
    for (const oldCitation of [
      "source: '《滴天髓》：「从势不分财官食伤",
      "source: '《三命通会》卷六：「从革：庚辛日见巳酉丑局",
      "source: '《三命通会》：「飞天禄马，庚子庚午壬子丙午等日",
      "source: '《三命通会》：「拱禄格，日时支拱出日干禄神",
    ]) {
      expect(SRC.includes(oldCitation), `不应再以「${oldCitation}」作引证`).toBe(false);
    }
  });

  it('锁3：飞天禄马格日柱改为原文四日（庚子/壬子/辛亥/癸亥）', () => {
    expect(SRC).toContain("['庚子', '壬子', '辛亥', '癸亥'].includes(dayGZ)");
    expect(SRC).not.toContain("['庚子', '庚午', '壬子', '丙午'].includes(dayGZ)");
    // B3339 条件实装后：未实装项仍须诚实登记
    expect(SRC).toContain('未实装');
    expect(SRC).toContain('合住禄马');
  });

  it('锁4：校勘留痕（B3338 标注在四条 source 内）', () => {
    const hits = SRC.split('B3338').length - 1;
    expect(hits).toBeGreaterThanOrEqual(4);
  });
});
