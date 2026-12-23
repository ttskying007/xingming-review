/**
 * B286 果老十二宫定格+贵贱贫疾格落表对拍测试
 *
 * 语料锚：《张果星宗》【十二宫定格】章（zhangguo_xingzong.txt @32735 起，【灵台星格】前）。
 * 落表原则：格名清单逐条直录；组头义理注单列直录；贵格为散文式官职论，按红线 2/
 * 诚实化整节直录不强行拆条（决策登记台账 B286 行）；不计分红线 5。
 */
import { describe, it, expect } from 'vitest';
import {
  GUOLAO_GONGZHU_DINGGE, GUOLAO_GONGZHU_GROUP_ORDER, GUOLAO_GONGZHU_GROUP_NOTES,
  GUOLAO_GUIGE_PROSE, getGuolaoGongzhu, listGuolaoGongzhuByGroup,
} from '../../src/engine/qizheng/qizheng_guolao_dingge';

describe('B286 十二宫定格清单完整性', () => {
  it('259 条全量，组分布与原文逐一清点一致', () => {
    expect(GUOLAO_GONGZHU_DINGGE.length).toBe(259);
    const expectDist: Record<string, number> = {
      身命合格: 16, 命主合格: 16, 田主合格: 10, 财星合格: 9,
      禄主合格: 11, 福星合格: 11, 妻星合格: 11, 嗣星合格: 10,
      身星忌格: 11, 命主忌格: 13, 田主忌格: 14, 财星忌格: 14,
      禄主忌格: 14, 福主忌格: 12, 妻星忌格: 13, 子星忌格: 13,
      诸星互格: 21, 贱格: 8, 贫格: 10, 疾格: 22,
    };
    for (const g of GUOLAO_GONGZHU_GROUP_ORDER) {
      expect(listGuolaoGongzhuByGroup(g).length, `组 ${g} 计数`).toBe(expectDist[g]);
    }
  });

  it('格名唯一无重、结构完备（仅 group/name 两字段）', () => {
    const names = GUOLAO_GONGZHU_DINGGE.map((g) => g.name);
    expect(new Set(names).size).toBe(names.length);
    for (const e of GUOLAO_GONGZHU_DINGGE) {
      expect(Object.keys(e).sort()).toEqual(['group', 'name']);
      expect(e.name.length).toBeGreaterThan(1);
    }
  });

  it('组序：合格八组→忌格八组→互格→贱贫疾', () => {
    expect(GUOLAO_GONGZHU_GROUP_ORDER).toEqual([
      '身命合格', '命主合格', '田主合格', '财星合格',
      '禄主合格', '福星合格', '妻星合格', '嗣星合格',
      '身星忌格', '命主忌格', '田主忌格', '财星忌格',
      '禄主忌格', '福主忌格', '妻星忌格', '子星忌格',
      '诸星互格', '贱格', '贫格', '疾格',
    ]);
  });
});

describe('B286 组头义理注直录抽核', () => {
  it('身命合格注：合格非富即贵…以身宫命宫主星相合相生得地而论之', () => {
    expect(GUOLAO_GONGZHU_GROUP_NOTES['身命合格']).toContain('合格非富即贵');
    expect(GUOLAO_GONGZHU_GROUP_NOTES['身命合格']).toContain('身宫命宫主星相合相生得地');
  });
  it('禄主合格注/财星合格注/诸星互格注', () => {
    expect(GUOLAO_GONGZHU_GROUP_NOTES['禄主合格']).toContain('官禄宫主星所临之地合格者主人富贵');
    expect(GUOLAO_GONGZHU_GROUP_NOTES['财星合格']).toContain('财帛宫主星所临之地而获业');
    expect(GUOLAO_GONGZHU_GROUP_NOTES['诸星互格']).toContain('各星互换有情有助');
  });
  it('忌格组注直录（身星/田主/妻星）', () => {
    expect(GUOLAO_GONGZHU_GROUP_NOTES['身星忌格']).toContain('身宫主星所忌');
    expect(GUOLAO_GONGZHU_GROUP_NOTES['田主忌格']).toContain('田主星所忌');
    expect(GUOLAO_GONGZHU_GROUP_NOTES['妻星忌格']).toContain('妻妾宫主星');
  });
});

describe('B286 代表条直证（每组抽核）', () => {
  it('身命合格：身坐崇勋/身临卦气在列', () => {
    expect(getGuolaoGongzhu('身坐崇勋')!.group).toBe('身命合格');
    expect(getGuolaoGongzhu('身临卦气')!.group).toBe('身命合格');
    expect(getGuolaoGongzhu('身居帝旺')!.group).toBe('身命合格');
  });
  it('命主合格：命主得经/命坐玉堂/命安马地', () => {
    expect(getGuolaoGongzhu('命主得经')!.group).toBe('命主合格');
    expect(getGuolaoGongzhu('命坐玉堂')!.group).toBe('命主合格');
    expect(getGuolaoGongzhu('命安马地')!.group).toBe('命主合格');
  });
  it('田财禄福妻嗣各合格组代表条', () => {
    expect(getGuolaoGongzhu('田入财垣')!.group).toBe('田主合格');
    expect(getGuolaoGongzhu('财居财位')!.group).toBe('财星合格');
    expect(getGuolaoGongzhu('禄守财宫')!.group).toBe('禄主合格');
    expect(getGuolaoGongzhu('福星逢生')!.group).toBe('福星合格');
    expect(getGuolaoGongzhu('妻居妻位')!.group).toBe('妻星合格');
    expect(getGuolaoGongzhu('嗣星归垣')!.group).toBe('嗣星合格');
  });
  it('忌格组代表条：田落九宫/十位逢罗/天狗临儿', () => {
    expect(getGuolaoGongzhu('田落九宫')!.group).toBe('田主忌格');
    expect(getGuolaoGongzhu('十位逢罗')!.group).toBe('禄主忌格');
    expect(getGuolaoGongzhu('天狗临儿')!.group).toBe('子星忌格');
    expect(getGuolaoGongzhu('地雌战室')!.group).toBe('妻星忌格');
  });
  it('诸星互格 21 条：命财互垣起、官福互垣收', () => {
    expect(getGuolaoGongzhu('命财互垣')!.group).toBe('诸星互格');
    expect(getGuolaoGongzhu('官福互垣')!.group).toBe('诸星互格');
    // 《星学大成》@145352 安命论「官福互垣」实例旁证
    expect(listGuolaoGongzhuByGroup('诸星互格').length).toBe(21);
  });
  it('贱格 8 条：日月拱夹刃雄起、殿驾拱刑囚收', () => {
    expect(getGuolaoGongzhu('日月拱夹刃雄')!.group).toBe('贱格');
    expect(getGuolaoGongzhu('殿驾拱刑囚')!.group).toBe('贱格');
  });
  it('贫格 10 条：暗耗拱田财起', () => {
    expect(getGuolaoGongzhu('暗耗拱田财')!.group).toBe('贫格');
    expect(getGuolaoGongzhu('身命会刑囚值难')!.group).toBe('贫格');
  });
  it('疾格 22 条：日月居八杀起、刃雄守命宫收', () => {
    expect(getGuolaoGongzhu('日月居八杀')!.group).toBe('疾格');
    expect(getGuolaoGongzhu('刃雄守命宫')!.group).toBe('疾格');
    expect(getGuolaoGongzhu('二杀同宫')!.group).toBe('疾格');
  });
});

describe('B286 贵格诚实化与不计分红线', () => {
  it('贵格散文整节直录（水一火二…官禄主犯限见丁），不强行拆条', () => {
    expect(GUOLAO_GUIGE_PROSE.startsWith('水一火二木三金四土五日六月七气八孛九罗十计十一')).toBe(true);
    expect(GUOLAO_GUIGE_PROSE).toContain('官魁日罗，掌印之官');
    expect(GUOLAO_GUIGE_PROSE).toContain('官禄主犯限见丁，忧日父月母');
    // 贵格不入条目表
    expect(GUOLAO_GONGZHU_GROUP_ORDER).not.toContain('贵格');
  });
  it('不计分红线：条目仅 group/name 两字段（类型层约束）', () => {
    for (const e of GUOLAO_GONGZHU_DINGGE) {
      expect(Object.keys(e).sort()).toEqual(['group', 'name']);
    }
  });
});
