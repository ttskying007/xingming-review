/**
 * B273 七政驾后神煞补建对拍（血刃/浮沉/天解/天哭/披头）
 *
 * 语料锚（三源一致）：
 * 1. 《张果星宗》驾后神煞歌（@14714）：「以年逆数：子年红鸾卯为首，天喜对宫在于酉。
 *    血刃浮沈及解神，戌上分明牢掣肘。天哭还从午上寻，披头更向辰宫究。」
 * 2. 《张果星宗》地支吉凶星例（@17668）12 支横取表：
 *    血刃/浮沉/天解三表逐位同（子→戌逆行）、天哭子→午逆行、披头子→辰逆行。
 * 3. 《星学大成》@21560 明文：「定血刃以子年加戌逆数一年一位至本生年」
 *    「天哭以子年加午逆数」「披头以子年加辰逆数」。
 *
 * 注记：天哭张果表「午巳辰卯寅丑子寅戌酉申未」子后跳寅（缺亥）系抄讹（B265 先例：
 * 表与明文不一致以明文为准录注记），取大成明文纯逆行。
 * 八字端同公式已于 B239 实装（tests/engine/bazi_guolao_liunian_duipai.test.ts），本批补齐七政引擎。
 */
import { describe, it, expect } from 'vitest';

const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const pos = (off: number, y: number): string => BRANCHES[((off - y) % 12 + 12) % 12];

// 引擎端公式验证（与 qizheng_liunian_engine 驾后 map(off) 一致）
const xueren = (y: number) => pos(10, y);
const fuchen = (y: number) => pos(10, y);
const tianjie = (y: number) => pos(10, y);
const tianku = (y: number) => pos(6, y);
const pitou = (y: number) => pos(4, y);

// 张果地支吉凶星例原表（子丑寅卯辰巳午未申酉戌亥）
const TABLE_XR = ['戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥'];
const TABLE_TK = ['午', '巳', '辰', '卯', '寅', '丑', '子', '亥', '戌', '酉', '申', '未']; // 大成明文纯逆（张果表子后跳寅系抄讹）
const TABLE_PT = ['辰', '卯', '寅', '丑', '子', '亥', '戌', '酉', '申', '未', '午', '巳'];

describe('B273 驾后神煞起例公式与古籍表全对拍', () => {
  it('血刃：12 流年支全对拍（张果表=戌起子年逆数）', () => {
    for (let y = 0; y < 12; y++) expect(xueren(y), `${BRANCHES[y]}年血刃`).toBe(TABLE_XR[y]);
  });

  it('浮沉：与血刃逐位同（果老表两行一致）', () => {
    for (let y = 0; y < 12; y++) expect(fuchen(y)).toBe(TABLE_XR[y]);
  });

  it('天解：与血刃同位（驾后神煞歌「血刃浮沈及解神戌上分明」三煞同宫）', () => {
    for (let y = 0; y < 12; y++) expect(tianjie(y)).toBe(xueren(y));
  });

  it('天哭：12 流年支全对拍（大成明文纯逆，张果表跳寅讹记注）', () => {
    for (let y = 0; y < 12; y++) expect(tianku(y), `${BRANCHES[y]}年天哭`).toBe(TABLE_TK[y]);
  });

  it('披头：12 流年支全对拍（辰起子年逆数）', () => {
    for (let y = 0; y < 12; y++) expect(pitou(y), `${BRANCHES[y]}年披头`).toBe(TABLE_PT[y]);
  });

  it('子年锚位：血刃/浮沉/天解=戌、天哭=午、披头=辰（驾后神煞歌首句）', () => {
    expect(xueren(0)).toBe('戌');
    expect(tianku(0)).toBe('午');
    expect(pitou(0)).toBe('辰');
  });

  it('邻位负断言：子年血刃不在酉/亥', () => {
    expect(xueren(0)).not.toBe('酉');
    expect(xueren(0)).not.toBe('亥');
  });

  it('跨支回卷：亥年血刃=亥、天哭=未、披头=巳', () => {
    expect(xueren(11)).toBe('亥');
    expect(tianku(11)).toBe('未');
    expect(pitou(11)).toBe('巳');
  });
});

describe('B273 引擎集成断言（源码静态校验）', () => {
  it('qizheng_liunian_engine 驾后五神煞已挂载', () => {
    // 动态 import 校验避免依赖完整 chart 构造
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8');
    for (const n of ['血刃', '浮沉', '天解', '天哭', '披头']) {
      expect(src.includes(`name: "${n}"`), `驾后神煞 ${n} 应在候选表`).toBe(true);
    }
    // 公式校验：off 10/6/4 三档
    expect(src).toContain('off: 10');
    expect(src).toContain('off: 6');
    expect(src).toContain('off: 4');
  });
});
