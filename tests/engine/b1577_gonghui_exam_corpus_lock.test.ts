/**
 * B1577 拱会科甲语证档案锁（B1326 1688 FN 候选扩容调查轮）。
 *
 * 调查结论（诚实登记，无引擎改动）：
 *  - 滴天髓 1688 戊辰「太岁辰字暗会水局」登科（申辰半合补全）仍为**单例批注**，
 *    《三命通会》拱格一般条文方向相反（拱禄拱贵忌填实），不能机械套用 → 维持 b1326 FN 登记，
 *    红线 4 不实装事件判据（重开条件：出现第二例真值同构或权威一般性法则）。
 *  - 登记两个**运级**科甲候选例（滴天髓阐微）：庚辰造（L2416 辛运入泮/酉运补廪/庚运登科，
 *    支会水局金水同心）、甲寅造（L4822 亥月从水，初运北方入泮登科）——待后续批考证全四柱。
 *  - 《三命通会》L1879「虚拱辰中水库为财」为一般性拱财法则候选（乙亥巳卯己巳甲子丞相例）。
 * 本锁固化语料关键文本防漂移；语料文件若重排，本锁先红提醒重校行号。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const CHANWEI = readFileSync(resolve(__dirname, '../../docs/gj/txt/ditiansui_chanwei.txt'), 'utf-8');
const TONGHUI = readFileSync(resolve(__dirname, '../../docs/gj/txt/sanming_tonghui.txt'), 'utf-8');

describe('B1577 拱会科甲语证档案锁', () => {
  it('锁1 1688 真值语证锚：任注「太岁辰字暗会水局之妙」在场（滴天髓阐微 L506）', () => {
    expect(CHANWEI).toContain('盖得太岁辰字，暗会水局之妙');
    expect(CHANWEI).toContain('此与前造只换一申字');
  });

  it('锁2 反方向一般条文：《三命通会》拱禄拱贵「忌填实」（证明不可机械套拱格条文于 1688）', () => {
    expect(TONGHUI).toContain('拱禄拱贵塡实则防');
    expect(TONGHUI).toContain('所拱之位怕塡实');
  });

  it('锁3 一般性拱财法则候选：《三命通会》虚拱辰中水库为财（乙亥巳卯己巳甲子丞相例）', () => {
    expect(TONGHUI).toContain('虚拱辰中水库为财');
    expect(TONGHUI).toContain('柱无辰字塡实不犯空亡破害刑冲乃丞相命余例推');
  });

  it('锁4 运级科甲候选池：庚辰造（支会水局，辛运入泮/酉运补廪/庚运登科）语证在场', () => {
    expect(CHANWEI).toContain('辛运入泮，酉运补廪，庚运登科');
    expect(CHANWEI).toContain('申运大旺财源');
  });

  it('锁5 运级科甲候选池：甲寅造（亥月从水，初运北方入泮登科）语证在场', () => {
    expect(CHANWEI).toContain('初运北方，入泮登科');
  });
});
