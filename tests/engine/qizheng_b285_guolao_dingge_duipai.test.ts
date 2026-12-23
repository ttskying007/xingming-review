/**
 * B285 果老十一曜定格清单落表对拍测试
 *
 * 语料锚：《张果星宗》【十一曜定格】章（zhangguo_xingzong.txt @29493 起）；批次 67
 * 考证 184 条目分布（日月合格 30/日月忌格 28/五星合格 27/五星忌格 15/四余合格 16/
 * 政余合格 34/政余忌格 16/诸星次格 18）与本表计数一致。
 * 落表原则：逐条原文直录；解释型数据本体不计分（红线 5）；昼夜/弦望/月令依赖在
 * 原文 condition 内自明，不臆造简化判定。
 */
import { describe, it, expect } from 'vitest';
import {
  GUOLAO_DINGGE, GUOLAO_DINGGE_GROUP_ORDER, GUOLAO_DINGGE_GROUP_NOTES,
  getGuolaoDingge, listGuolaoDinggeByGroup,
} from '../../src/engine/qizheng/qizheng_guolao_dingge';

describe('B285 十一曜定格清单完整性', () => {
  it('184 条全量，组分布与批次 67 考证一致', () => {
    expect(GUOLAO_DINGGE.length).toBe(184);
    const expectDist: Record<string, number> = {
      日月合格: 30, 日月忌格: 28, 五星合格: 27, 五星忌格: 15,
      四余合格: 16, 政余合格: 34, 政余忌格: 16, 诸星次格: 18,
    };
    for (const g of GUOLAO_DINGGE_GROUP_ORDER) {
      expect(listGuolaoDinggeByGroup(g).length, `组 ${g} 计数`).toBe(expectDist[g]);
    }
  });

  it('组序与原文小题顺序一致（合格系在前、忌格紧随）', () => {
    expect(GUOLAO_DINGGE_GROUP_ORDER).toEqual([
      '日月合格', '日月忌格', '五星合格', '五星忌格',
      '四余合格', '政余合格', '政余忌格', '诸星次格',
    ]);
    // 表内分组顺序亦按组序
    const seen: string[] = [];
    for (const e of GUOLAO_DINGGE) {
      if (seen[seen.length - 1] !== e.group) {
        expect(seen).not.toContain(e.group); // 组不回跳
        seen.push(e.group);
      }
    }
    expect(seen).toEqual(GUOLAO_DINGGE_GROUP_ORDER);
  });

  it('格名唯一无重、结构完备', () => {
    const names = GUOLAO_DINGGE.map((g) => g.name);
    expect(new Set(names).size).toBe(names.length);
    for (const e of GUOLAO_DINGGE) {
      expect(e.name.length).toBeGreaterThan(1);
      expect(e.condition.length).toBeGreaterThan(1); // 十一曜拱端门/帝座/天门/地户原文仅二三位字
    }
  });

  it('组头注直录（日月专取拱夹/五星居于垣局）', () => {
    expect(GUOLAO_DINGGE_GROUP_NOTES['日月忌格']).toContain('日月专取拱夹');
    expect(GUOLAO_DINGGE_GROUP_NOTES['五星忌格']).toContain('居于垣局则腰金重重');
    expect(GUOLAO_DINGGE_GROUP_NOTES['四余合格']).toContain('气孛罗计');
  });
});

describe('B285 原文直证抽核（每组代表条）', () => {
  it('日月合格：日月居垣=日居午月居未；日月并明=昼生', () => {
    const g = getGuolaoDingge('日月居垣')!;
    expect(g.group).toBe('日月合格');
    expect(g.condition).toBe('日居午，月居未');
    expect(getGuolaoDingge('日月并明')!.condition).toContain('昼生合格');
    expect(getGuolaoDingge('日东月西')!.condition).toContain('寅卯辰谓东方');
  });

  it('日月忌格：日居月位=日在未宫；孤阳无辅/寒月单行', () => {
    expect(getGuolaoDingge('日居月位')!.condition).toContain('日在未宫');
    expect(getGuolaoDingge('孤阳无辅')!.condition).toContain('孤君独立');
    expect(getGuolaoDingge('寒月单行')!.condition).toContain('冬月寒凝');
  });

  it('五星合格：五垣五殿宿度表', () => {
    expect(getGuolaoDingge('岁星居垣')!.condition).toContain('木在寅亥二宫');
    expect(getGuolaoDingge('荧惑居垣')!.condition).toContain('火在卯戌二宫');
    expect(getGuolaoDingge('太白居垣')!.condition).toContain('金在辰酉二宫');
    expect(getGuolaoDingge('木星升殿')!.condition).toContain('角斗奎井');
    expect(getGuolaoDingge('水星升殿')!.condition).toContain('箕壁参轸');
  });

  it('五星合格：季节/昼夜依赖原文自明（木月清贵弦朢夜生/火土高强夏生）', () => {
    expect(getGuolaoDingge('木月清贵')!.condition).toContain('弦朢夜生');
    expect(getGuolaoDingge('金助月华')!.condition).toContain('夜生秋天');
    expect(getGuolaoDingge('火土高强')!.condition).toContain('夏生');
  });

  it('五星忌格：五行相克入宫 10 条+相克 5 条', () => {
    expect(getGuolaoDingge('木入金乡')!.condition).toContain('木在辰酉二宫');
    expect(getGuolaoDingge('水居土室')!.condition).toContain('水在子丑二宫');
    expect(getGuolaoDingge('火金交战')!.condition).toContain('火金相克');
  });

  it('四余合格：罗计中分=罗午计子；太乙抱蟾弦朢夜诞', () => {
    expect(getGuolaoDingge('罗计中分')!.condition).toContain('罗午计子');
    expect(getGuolaoDingge('太乙抱蟾')!.condition).toContain('弦朢夜诞');
    expect(getGuolaoDingge('一星跳垣')!.condition).toContain('漏出');
  });

  it('政余合格：七政入垣+诸拱端门帝座', () => {
    expect(getGuolaoDingge('七政入垣')!.condition).toContain('各居本垣');
    expect(getGuolaoDingge('十一曜拱端门')!.condition).toContain('子位');
    expect(getGuolaoDingge('十一曜拱帝座')!.condition).toContain('午位');
  });

  it('政余忌格：火罗犯日/土计掩月昼夜分忌', () => {
    expect(getGuolaoDingge('火罗犯日')!.condition).toContain('昼日怕火');
    expect(getGuolaoDingge('土计掩月')!.condition).toContain('夜月忌土');
  });

  it('诸星次格：八杀朝天多句义理完整并条', () => {
    const g = getGuolaoDingge('八杀朝天')!;
    expect(g.condition).toContain('如戌命火');
    expect(g.condition).toContain('此三星独占天门');
    expect(g.condition).toContain('夜生显贵之人也');
    expect(getGuolaoDingge('星照本家')!.condition).toContain('纳音星为寿元');
  });
});

describe('B285 同名异系与诚实化', () => {
  it('居三隔三/水火既济与妙选（B284 八字系）同名异系并行，group 各归其系', () => {
    const ju = getGuolaoDingge('居三隔三')!;
    expect(ju.group).toBe('政余合格');
    expect(ju.condition).toContain('三位有星'); // 果老义：三位有星三位无星，与妙选八字义不同
    const sf = getGuolaoDingge('水火既济')!;
    expect(sf.group).toBe('政余合格');
    expect(sf.condition).toContain('水子火午');
    // 八字系同名格在妙选表中不受影响
  });

  it('不计分红线：表内无 score/eff 等计分字段（类型层约束）', () => {
    for (const e of GUOLAO_DINGGE) {
      const keys = Object.keys(e);
      for (const k of keys) {
        expect(['group', 'name', 'condition']).toContain(k);
      }
    }
  });
});
