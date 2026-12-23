/**
 * B2754 永久锁：《人子须知》审龙入首总诀条文补录（⑥古籍条文未收录闭环——龙法卷四）
 *
 * 语证：docs/gj/txt/renzi_xuzhi.txt L359/L362 段——「未论千里来龙，且看到头融结」/
 * 「审龙之要，必于入首近穴数节内为紧」/「合吉则吉，类凶则凶，祸福亲切，不差毫末也」/
 * 「千里来龙看到头。若到头近穴处龙既不好…」——B2607 verdictDragonAuthenticity 的
 * 裁断语义源（只入首近穴数节内察之）的总诀原文，此前条文库未收录。
 */
import { describe, it, expect } from 'vitest';
import { renziXuzhiPassages } from '../../src/engine/fengshui/passages/renzi_xuzhi.ts';

describe('B2754 人子须知审龙条文补录', () => {
  it('锁1：四条新条文在场且 verified_original', () => {
    for (const id of ['RZXZ_031', 'RZXZ_032', 'RZXZ_033', 'RZXZ_034']) {
      const p = renziXuzhiPassages.find((x) => x.id === id);
      expect(p, id).toBeDefined();
      expect(p!.sourceVerification).toBe('verified_original');
      expect(p!.source).toBe('地理人子须知');
    }
  });

  it('锁2：原文逐字校勘锚（防 unicode 错字——B2675 教训）', () => {
    const t31 = renziXuzhiPassages.find((x) => x.id === 'RZXZ_031')!.text;
    expect(t31).toContain('未论千里来龙，且看到头融结');
    expect(t31).toContain('入首穴后二三节、四五节内以至少祖山为紧切');
    const t32 = renziXuzhiPassages.find((x) => x.id === 'RZXZ_032')!.text;
    expect(t32).toBe('审龙之要，必于入首近穴数节内为紧。');
    const t33 = renziXuzhiPassages.find((x) => x.id === 'RZXZ_033')!.text;
    expect(t33).toContain('的于少祖山以下审之，合吉则吉，类凶则凶，祸福亲切，不差毫末也');
    const t34 = renziXuzhiPassages.find((x) => x.id === 'RZXZ_034')!.text;
    expect(t34).toContain('千里来龙看到头');
    expect(t34).toContain('其远处虽有好龙，不能受用');
  });

  it('锁3：keyword 可检索——四新条文关键词各自可命中', () => {
    const ks = ['审龙', '入首近穴', '少祖山', '千里来龙'];
    const hits = renziXuzhiPassages.filter((p) => p.keywords.some((k) => ks.includes(k)));
    expect(hits.length).toBeGreaterThanOrEqual(4);
  });
});
