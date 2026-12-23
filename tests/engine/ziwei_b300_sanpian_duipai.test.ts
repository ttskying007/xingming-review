/**
 * B300 对拍测试：《紫微斗数全书》三篇补录（第346/348/349 篇）
 *
 * 语料锚：docs/gj/txt/ziwei_doushu_quanshu.txt（ziweishuyuan 网页抓取）【原文】区直录：
 *   - 第346篇 论男女命同异：zw_nm_001-002（总纲+男命看宫诀）、zw_nv_001（女命看宫诀，编者夹注剥离）
 *   - 第348篇 论小儿命、生时、吉凶、刑克等：zw_xe_001-005（顶门诀/睡姿诀/安命吉凶/子时定准/小儿克亲）
 *   - 第349篇 论命先富后贫、先贫后富：zw_fb_001-002（先成后败/先贫后富）
 * 共 10 新条。解释型/歌诀不挂 rule（红线 5）；【注解】现代白话不落（B293 律）。
 *
 * 教训应用（B297）：语料存在前文重复段——锚断言一律用 corpusFlat.indexOf(text, 篇区起点) 篇区内查找；
 * s/e 锚与查找串同源（都在 corpusFlat 上算）。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import ziweiPassages from '../../src/engine/classics/ziwei_passages';

const corpus = readFileSync(join(process.cwd(), 'docs/gj/txt/ziwei_doushu_quanshu.txt'), 'utf-8').replace(/\r/g, '');
const corpusFlat = corpus.replace(/\n/g, '');

// 篇区锚（corpusFlat 上定位）：346 起 → 349 止（350 篇头前）
const S346 = corpusFlat.indexOf('第346篇 紫微斗数全书—论男女命同异');
const S349 = corpusFlat.indexOf('第349篇 论命先富后贫、先贫后富');
const S350 = corpusFlat.indexOf('第350篇 论大限十年祸福何如');
expect(S346).toBeGreaterThan(0);
expect(S349).toBeGreaterThan(S346);
expect(S350).toBeGreaterThan(S349);

const NEW_IDS = [
  'zw_nm_001', 'zw_nm_002', 'zw_nv_001',
  'zw_xe_001', 'zw_xe_002', 'zw_xe_003', 'zw_xe_004', 'zw_xe_005',
  'zw_fb_001', 'zw_fb_002',
];

function get(id: string) {
  const hit = ziweiPassages.find((p) => p.id === id);
  expect(hit, `id ${id} 应存在`).toBeDefined();
  return hit!;
}

describe('B300 三篇补录对拍', () => {
  it('10 新条全部存在且 id 全库唯一', () => {
    const allIds = ziweiPassages.map((p) => p.id);
    expect(new Set(allIds).size).toBe(allIds.length);
    for (const id of NEW_IDS) expect(allIds.filter((x) => x === id).length).toBe(1);
  });

  it('语料直录校验：每条 text 原位见于对应篇区（篇区内 indexOf，B297 教训）', () => {
    // 346/348 篇区：S346 → S349；349 篇区：S349 → S350
    for (const id of NEW_IDS) {
      const p = get(id);
      const flatText = p.text.replace(/\n/g, '');
      let expectText = flatText;
      if (id === 'zw_nv_001') {
        // 编者夹注剥离条（B293 律）：语料去夹注后应与 text 全等（程序化替代直查）
        const raw = corpusFlat.slice(corpusFlat.indexOf('女命，先看身、命吉凶', S346), corpusFlat.indexOf('以官禄迁移七宫为陷（原书中为陷字，）。', S346) + '以官禄迁移七宫为陷（原书中为陷字，）。'.length);
        expect(raw.replace('（原书中为陷字，）', '')).toBe(flatText);
        continue;
      }
      const inRange =
        corpusFlat.indexOf(expectText, S346) !== -1 && corpusFlat.indexOf(expectText, S346) < (id.startsWith('zw_fb') ? S350 : S349);
      expect(inRange, `${id} 应原位见于篇区`).toBe(true);
    }
  });

  it('第346篇：男女命同异三条直证', () => {
    expect(get('zw_nm_001').text).toBe('男女命不同，星辰各别。');
    expect(get('zw_nm_002').text).toContain('男命，先看身、命，次看财帛、官禄、迁移');
    expect(get('zw_nm_002').text).toContain('则僧道之命，否则贫穷孤独');
    expect(get('zw_nv_001').text).toContain('若七杀单居福德必为娼婢');
    expect(get('zw_nv_001').text).toContain('以官禄迁移七宫为陷');
    // 编者夹注已剥离（B293 律）：不再含括注
    expect(get('zw_nv_001').text).not.toContain('原书中为陷字');
    expect(get('zw_nv_001').interpretation).toContain('编者夹注');
  });

  it('第348篇：小儿命五诀直证', () => {
    expect(get('zw_xe_001').text).toBe('子午卯酉单顶门，或偏左边二三分，寅申巳亥亦单顶，偏居右去始为真，辰戌丑未是双顶，胞胎受定正时辰。');
    expect(get('zw_xe_002').text).toBe('子午卯酉面向天，寅申巳亥侧身眠，辰戌丑未脸伏地，临盆当试用心坚。');
    expect(get('zw_xe_003').text).toContain('凡男女生在寅午戌、申子辰六阳时，安命在此六宫者吉');
    expect(get('zw_xe_003').text).toContain('反此则少遂');
    expect(get('zw_xe_004').text).toContain('如人生子亥二时最难定准');
    expect(get('zw_xe_004').text).toContain('必须罗经以定真确时候');
    // 克亲诀形讹照录（B265 律）：「辰戍丑未时」戍字保留
    expect(get('zw_xe_005').text).toContain('见辰戍丑未时最毒');
    expect(get('zw_xe_005').text).toContain('主先克父，出十六岁则不论');
    expect(get('zw_xe_005').text).toContain('主先克母');
    expect(get('zw_xe_005').interpretation).toContain('戍字形讹照录');
  });

  it('第349篇：先富后贫两条直证', () => {
    expect(get('zw_fb_001').text).toContain('却是限步逢凶，大小二限及太岁相冲照');
    expect(get('zw_fb_001').text).toContain('所谓先成后败，先大后小也');
    expect(get('zw_fb_002').text).toContain('后因限步相扶，星辰逢吉曜庙旺');
    expect(get('zw_fb_002').text).toContain('所谓先贫后富，先小后大是也');
  });

  it('现代白话不落：篇区【注解】句不在任何新条 text 中', () => {
    const texts = NEW_IDS.map((id) => get(id).text).join('|');
    expect(texts).not.toContain('刘韫龄');
    expect(texts).not.toContain('现在社会男女平等');
    expect(texts).not.toContain('带货网红');
    expect(texts).not.toContain('本派排盘准则');
  });

  it('解释型不挂 rule（红线 5）：10 新条均无 rule 字段', () => {
    for (const id of NEW_IDS) expect(get(id).rule).toBeUndefined();
  });

  it('sourceVerification 均为 verified_original 且 source/chapter 正确', () => {
    for (const id of NEW_IDS) {
      const p = get(id);
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.source).toBe('紫微斗数全书');
    }
    expect(get('zw_nm_001').chapter).toBe('论男女命同异');
    expect(get('zw_xe_001').chapter).toBe('论小儿命');
    expect(get('zw_fb_001').chapter).toBe('论命先富后贫、先贫后富');
  });
});
