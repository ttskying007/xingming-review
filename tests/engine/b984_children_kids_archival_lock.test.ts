/**
 * B984 永久测试：小儿关煞 **封档登记**（诚实化·红线 4）
 *
 * 审计（`na` 缺口余量最大的一块：children 类 85 条）：
 *   · 本仓语料《三命通会》**明言**：「若夫百日关、铁蛇关、鸡飞关、阎王关、深水关、鬼门关、
 *     四季关、四柱关、将军箭，**其说见百中经可考，然多不验故不录**」
 *     （`sanming_tonghui.txt`）——**古籍层面对该组关煞整体采取「不录」态度**；
 *   · 《五行精纪》虽载「鬼门关」歌诀（「子人逢酉，丑居午，寅未交加申卯安，亥问凶辰戌怕巳」），
 *     但仅覆盖 子/丑/寅/未/辰/戌 等少数年支且「亥问凶」句歧义，**起例不全** ⇒ 依**红线 4
 *     （无据不臆造）不补全**。
 *
 * 结论：children 89 条中已实装 **17 条**（B984 初封 4 条：c001 阎王关/c002 将军箭/
 *   c003 四柱关/c004 百日关；B1294 第一批 13 条 + B1295 第二批 3 条（c017 铁蛇/c026 取命/c028 浴盆）+ B1296 第三批 2 条（c006 断桥/c036 金锁）均依《命海全编》卷首袁天罡小儿关煞类例补实装：
 *   c005 千日/c008 落井/c010 深水/c011 鬼门/c012 夜啼/c013 汤火/c015 短命/c018 五鬼/
 *   c019 天狗/c027 急脚/c032 雷公/c033 天吊/c035 断肠），**72 条维持 `na` 并封档登记**
 *   （注明古籍依据与补全前提）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B984 小儿关煞封档登记', () => {
  const children = SHENSHA_LIB.filter((d) => d.category === 'children');
  const implemented = children.filter((d) => d.method !== 'na');

  it('children 共 91 条，已实装恰 25 条（边界锁定；B1307 补录 c090/c091+实装 c069）', () => {
    expect(children.length).toBe(91);
    expect(implemented.length).toBe(25);
    expect(implemented.map((d) => d.id).sort()).toEqual([
      'c001', 'c002', 'c003', 'c004', 'c005',
      // B1294 第一批 + B1295 第二批（命海全编卷首袁天罡小儿关煞类例）
      'c006', 'c008', 'c010', 'c011', 'c012', 'c013', 'c015',
      'c017', 'c018', 'c019', 'c026', 'c027', 'c028',
      'c032', 'c033', 'c035', 'c036',
      // B1307：c069 水火关实装 + 补录 c090 下情关/c091 金锁匙关
      'c069', 'c090', 'c091',
    ]);
    // 均以 children: 前缀调用（宫层/计分共有实现）
    for (const d of implemented) expect(d.method.startsWith('children:')).toBe(true);
  });

  it('其余 66 条维持 na（不得静默实装）', () => {
    const naChildren = children.filter((d) => d.method === 'na');
    expect(naChildren.length).toBe(66);
  });

  it('封档登记在案（古籍依据 + 补全前提）', () => {
    const src = read('src/engine/bazi/shensha_lib.ts');
    expect(src).toContain('B984 小儿关煞封档登记');
    expect(src).toContain('然多不验故不录');
    expect(src).toContain('红线 4');
    expect(src).toContain('百中经');
  });

  it('语料双向锚：三命通会「多不验故不录」与五行精纪「鬼门关」歌诀均在仓', () => {
    const tonghui = read('docs/gj/txt/sanming_tonghui.txt');
    expect(tonghui).toContain('多不验故不录');
    expect(tonghui).toContain('鬼门关');
    const jingji = read('docs/gj/txt/wuxing_jingji.txt');
    expect(jingji).toContain('子人逢酉丑居午');
    expect(jingji).toContain('此神皆是鬼门关');
  });

  // ── B1293：《命海全编》卷一关煞起例采集 → 封档前提部分达成 ──
  // 识典 HY1442 卷一录 28 关完整起例歌（docs/gj/txt/minghai_quanbian_juan1_xingzong_qili.txt），
  // 打破 B984「须先取得完整可校勘起例」前提；补实装逐条对拍+测试锁分批进行（B1294+）。
  it('B1293 互证锚：命海全编卷一将军箭起例在仓，c002 口径已修正为时支（月支·时支）', () => {
    const minghai = read('docs/gj/txt/minghai_quanbian_juan1_xingzong_qili.txt');
    expect(minghai).toContain('将军箭');
    const c002 = children.find((d) => d.id === 'c002')!;
    expect(c002.base).toBe('月支·时支');
    expect(c002.meaning).toContain('命海全编');
  });

  // ── B1294 第一批：命海全编卷首袁天罡小儿关煞类例 13 条补实装 ──
  // 原文补录：docs/gj/txt/minghai_quanbian_juan1_xiaoer_guansha_yuanwen.txt（OCR 保真）；
  // 柱位基准依卷末总纲「小兒之命當論時辰爲主」结构性推断为时支，逐条测试锁见
  // tests/engine/bazi/shensha_lib.test.ts B1294 段。
  it('B1294 互证锚：关煞原文补录在仓 + 13+3+2 条均标注命海全编语源', () => {
    const yuanwen = read('docs/gj/txt/minghai_quanbian_juan1_xiaoer_guansha_yuanwen.txt');
    expect(yuanwen).toContain('袁天罡');
    expect(yuanwen).toContain('千日關');
    expect(yuanwen).toContain('小兒之命，當論時辰爲主');
    const b1294Ids = ['c005', 'c008', 'c010', 'c011', 'c012', 'c013', 'c015', 'c018', 'c019', 'c027', 'c032', 'c033', 'c035', 'c017', 'c026', 'c028', 'c006', 'c036'];
    for (const id of b1294Ids) {
      const d = children.find((x) => x.id === id)!;
      expect(d.meaning).toContain('命海全编');
    }
  });
});
