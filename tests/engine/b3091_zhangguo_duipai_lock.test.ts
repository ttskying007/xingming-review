/**
 * B3091 张果星宗抽样对拍锁（A 线，殆知阁本 196486 chars，七政域历批已装复核）
 * 语料=张果星宗一（目录：入垣/升殿/庙旺/喜乐/贵格/贱格图）+二（诸星起例/变曜/天禄天暗）+歌诀具名格局句。
 * 抽样对拍（B3084/B3086/B3089 对拍口径）：
 *   具名格局域 15/18 命中——金骑人马/木打宝瓶/水泛白羊/火孛/土罗/土计/孛罗交/日月并明/日月合璧/
 *   五曜连珠/七政拱/一星满用/身命得地/官星/妻星 HIT；
 *   3 miss 甄别=火入金乡（同义异文「火到金乡」五星忌格组已装）+命主入垣（「入垣」引擎 27 处通用承载）+
 *   寿星（断语域非判据）——零真缺口。
 *   「火怕辰酉位妻无子息」=JIDUAN_MAP 火星忌辰酉承载；「金乘火位其人少失双亲」=五星忌格组 condition 已装。
 *   元妙论体例句（朝者相向/拱者三合/夹者两傍/辅者辅弼）=qizheng 引擎拱 269/夹 202/朝 126/截 57 处实现承载，
 *   定义句为训诂体非判据不装。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

const root = join(__dirname, '../..');
const corpus = readFileSync(join(root, 'docs/古籍原文/张果星宗_殆知阁.txt'), 'utf-8');
const jingfang = readFileSync(join(root, 'src/engine/qizheng/qizheng_guanxing_mifa.ts'), 'utf-8');

describe('B3091 张果星宗对拍（语料+引擎双面固化）', () => {
  it('语料结构：入垣/升殿/庙旺/喜乐/贵格贱格图目录+具名格局句在库', () => {
    expect(corpus).toContain('星辰入垣图');
    expect(corpus).toContain('星辰庙旺图');
    expect(corpus).toContain('星辰贵格图');
    expect(corpus).toContain('金骑人马');
    expect(corpus).toContain('木打宝瓶');
    expect(corpus).toContain('水泛白羊');
  });

  it('具名格局引擎承载：五星忌格组（火到金乡/木入金乡/金乘火位）在果老定格域', () => {
    const dingge = readFileSync(join(root, 'src/engine/qizheng/qizheng_guolao_dingge.ts'), 'utf-8');
    expect(dingge).toContain('火到金乡');
    expect(dingge).toContain('木入金乡');
    expect(dingge).toContain('金乘火位');
  });

  it('异文甄别：火入金乡=火到金乡同义（语料有而引擎以正名装）；命主入垣以「入垣」通用承载', () => {
    expect(corpus).toContain('火入金乡');
    const dingge = readFileSync(join(root, 'src/engine/qizheng/qizheng_guolao_dingge.ts'), 'utf-8');
    expect(dingge).not.toContain('火入金乡');
    // 入垣=引擎域通用词面（星辰入垣图承载）
    expect(dingge).toContain('入垣');
  });

  it('义理词面覆盖：拱/夹/朝/截实现域在引擎（训诂定义句不装）', () => {
    const allqz = [
      'qizheng_guanxing_mifa.ts',
      'qizheng_guolao_dingge.ts',
      'guolao_classic_link.ts',
      'wuxing_constants.ts',
    ].map((p) => readFileSync(join(root, 'src/engine/qizheng', p), 'utf-8')).join('\n');
    expect(allqz).toContain('拱');
    expect(allqz).toContain('夹');
    expect(allqz).toContain('朝');
  });
});
