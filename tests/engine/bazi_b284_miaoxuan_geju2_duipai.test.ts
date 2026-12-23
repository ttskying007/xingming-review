/**
 * B284 兰台妙选第二梯次 20 格对拍测试
 *
 * 语料锚：lantai_miaoxuan.txt 全文（B282 候选池 20 格全数在库；三处候选名为转写，
 * 以妙选正文为正：宝剑冲牛斗→剑气冲牛斗、五星入垣→五行入垣、一旬睦集→一旬中睦集）。
 * 落表原则：起例原文直录；解释型数据本体不计分（红线 5）；依赖月令/昼夜/时柱/方向
 * 在 inputDeps 明示（诚实化，不臆造四柱简化判定）。
 */
import { describe, it, expect } from 'vitest';
import {
  MIAOXUAN_GEJU, getMiaoxuanGeju, listMiaoxuanGejuByDeps,
} from '../../src/engine/bazi/bazi_miaoxuan_geju';

const B284_NAMES = [
  '三奇拱贵', '贵人捧印', '攀龙附凤', '居三隔三', '四字俱生',
  '凤舞顺风', '虎卧凤阙', '龙虎拱门', '鱼跃龙池', '灯花拂剑',
  '金柜藏珠', '剑气冲牛斗', '云龙风虎', '源远流清', '争斗伏降',
  '一旬中睦集', '五行入垣', '水火既济', '兔入月宫', '云腾雨施',
];

describe('B284 妙选第二梯次完整性', () => {
  it('20 格全量在库且全表 54 格无重', () => {
    expect(MIAOXUAN_GEJU.length).toBe(131) // B2454 诚实核对真值;；B3205 补收四批 131 // B1303 补录四格（蛇化青龙入天池/麟逢凤沼/水绕花堤/驾海长虹）
    for (const name of B284_NAMES) {
      expect(getMiaoxuanGeju(name), `缺格 ${name}`).not.toBeNull();
    }
    const names = MIAOXUAN_GEJU.map((g) => g.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('B284 格全部为解释型数据：不计分字段不存在、结构完备', () => {
    for (const name of B284_NAMES) {
      const g = getMiaoxuanGeju(name)!;
      expect(g.couplet.length).toBeGreaterThan(3);
      expect(g.condition.length).toBeGreaterThan(10);
      expect(g.miaoxuanRaw.length).toBeGreaterThan(5);
      expect(g.inputDeps.length).toBeGreaterThan(0);
    }
  });

  it('候选名三处转写以妙选正文为正（旧名不在库）', () => {
    expect(getMiaoxuanGeju('宝剑冲牛斗')).toBeNull();
    expect(getMiaoxuanGeju('五星入垣')).toBeNull();
    expect(getMiaoxuanGeju('一旬睦集')).toBeNull();
    expect(getMiaoxuanGeju('剑气冲牛斗')!.variantNotes).toContain('转写');
    expect(getMiaoxuanGeju('五行入垣')!.variantNotes).toContain('转写');
    expect(getMiaoxuanGeju('一旬中睦集')!.variantNotes).toContain('省「中」字');
  });
});

describe('B284 妙选原文直证起例', () => {
  it('三奇拱贵：三奇三系+六组拱贵表', () => {
    const g = getMiaoxuanGeju('三奇拱贵')!;
    expect(g.condition).toContain('乙丙丁乃天上之三奇');
    expect(g.condition).toContain('甲戊庚乃地下之三奇');
    expect(g.condition).toContain('壬癸辛乃人中之三奇');
    expect(g.condition).toContain('乙己人拱鼠猴');
    expect(g.condition).toContain('丙丁人拱猪鸡');
    expect(g.condition).toContain('甲戊人拱牛羊');
    expect(g.condition).toContain('壬癸人拱兔蛇');
    expect(g.condition).toContain('庚辛人拱马虎');
  });

  it('贵人捧印：四印库+两正例（丙申丁酉拱戊戌/壬辰癸巳拱庚辰）', () => {
    const g = getMiaoxuanGeju('贵人捧印')!;
    expect(g.condition).toContain('火以戌为印');
    expect(g.condition).toContain('木以未为印');
    expect(g.condition).toContain('金以丑为印');
    expect(g.condition).toContain('水土以辰为印');
    expect(g.condition).toContain('拱一戊戌');
    expect(g.condition).toContain('拱一庚辰');
  });

  it('攀龙附凤：辰酉互见+乙酉庚辰紫暗大煞除外', () => {
    const g = getMiaoxuanGeju('攀龙附凤')!;
    expect(g.condition).toContain('辰为龙宫');
    expect(g.condition).toContain('酉为凤沼');
    expect(g.condition).toContain('乙酉见庚辰');
    expect(g.condition).toContain('紫暗大煞');
  });

  it('居三隔三：本命顺数第三位（丙寅→戊辰→庚午→壬申）', () => {
    const g = getMiaoxuanGeju('居三隔三')!;
    expect(g.condition).toContain('顺数至第三位');
    expect(g.condition).toContain('丙寅得戊辰');
    expect(g.condition).toContain('戊辰见庚午');
    expect(g.condition).toContain('庚午见壬申');
  });

  it('四字俱生：四位纳音自生+惟寅申巳亥（四仲四季无自生）', () => {
    const g = getMiaoxuanGeju('四字俱生')!;
    expect(g.condition).toContain('年月日时纳音四位');
    expect(g.condition).toContain('如水生亥');
    expect(g.condition).toContain('火生寅');
    expect(g.condition).toContain('惟寅申巳亥');
    expect(g.condition).toContain('四仲四季则无自生之理');
  });

  it('凤舞顺风：酉人得巳+五月+丁巳乙巳己巳+破碎卷帘煞戒', () => {
    const g = getMiaoxuanGeju('凤舞顺风')!;
    expect(g.condition).toContain('酉宫为凤');
    expect(g.condition).toContain('巳宫为风');
    expect(g.condition).toContain('生于五月');
    expect(g.condition).toContain('丁巳乙巳己巳');
    expect(g.condition).toContain('破碎');
    expect(g.condition).toContain('卷帘');
    expect(g.inputDeps).toContain('月令');
  });

  it('虎卧凤阙：寅人见酉/酉人见寅时+箕风毕雨', () => {
    const g = getMiaoxuanGeju('虎卧凤阙')!;
    expect(g.condition).toContain('寅生人见酉');
    expect(g.condition).toContain('酉生人见寅时');
    expect(g.condition).toContain('箕星好风');
    expect(g.condition).toContain('毕星好雨');
  });

  it('龙虎拱门：对冲为门（酉人门在卯）虚得寅辰', () => {
    const g = getMiaoxuanGeju('龙虎拱门')!;
    expect(g.condition).toContain('对为冲为天门');
    expect(g.condition).toContain('酉人对冲是卯');
    expect(g.condition).toContain('不见卯而得寅辰');
  });

  it('鱼跃龙池：亥生人得壬辰时为正（辰人得亥非——方向性）', () => {
    const g = getMiaoxuanGeju('鱼跃龙池')!;
    expect(g.condition).toContain('亥生人得壬辰时');
    expect(g.condition).toContain('辰人得亥则非');
    expect(g.condition).toContain('亥遇辰亦非');
    expect(g.inputDeps).toContain('时柱');
  });

  it('灯花拂剑：壬申癸酉（剑）↔甲辰乙巳（灯）互见', () => {
    const g = getMiaoxuanGeju('灯花拂剑')!;
    expect(g.condition).toContain('壬申癸酉为宝剑');
    expect(g.condition).toContain('甲辰乙巳为灯');
    expect(g.condition).toContain('皆合于此格');
  });

  it('金柜藏珠：金命禄马虚藏中央一辰（辛巳得戌：禄酉马亥夹戌）——与暗灯添油非一格', () => {
    const g = getMiaoxuanGeju('金柜藏珠')!;
    expect(g.condition).toContain('金命之禄马');
    expect(g.condition).toContain('辛巳生人得戌');
    expect(g.condition).toContain('辛禄在酉');
    expect(g.condition).toContain('马在亥');
    expect(g.condition).toContain('禄马藏于其中');
    expect(g.variantNotes).toContain('暗灯添油');
  });

  it('剑气冲牛斗：壬申癸酉剑锋金得丑（乙丑为正/癸丑为匣/己丑丁丑非）', () => {
    const g = getMiaoxuanGeju('剑气冲牛斗')!;
    expect(g.condition).toContain('斗牛丑宫');
    expect(g.condition).toContain('壬申癸酉剑锋金');
    expect(g.condition).toContain('乙丑为正');
    expect(g.condition).toContain('癸丑则为剑之匣');
    expect(g.condition).toContain('己丑丁丑则非');
  });

  it('云龙风虎：寅卯辰巳一顺力重/倒乱力轻', () => {
    const g = getMiaoxuanGeju('云龙风虎')!;
    expect(g.condition).toContain('寅为虎');
    expect(g.condition).toContain('卯为雷');
    expect(g.condition).toContain('辰为龙');
    expect(g.condition).toContain('巳为风');
    expect(g.condition).toContain('一顺为妙');
    expect(g.condition).toContain('倒乱者则力轻');
  });

  it('源远流清：水命见寅卯为源远+纳音见金为流清+有土虚名', () => {
    const g = getMiaoxuanGeju('源远流清')!;
    expect(g.condition).toContain('水命见寅卯为源远');
    expect(g.condition).toContain('纳音见金为流清');
    expect(g.condition).toContain('若有土则虚名');
  });

  it('争斗伏降：下四位克生年（一争二斗三降四伏）+坐空福轻', () => {
    const g = getMiaoxuanGeju('争斗伏降')!;
    expect(g.condition).toContain('下四位克生年');
    expect(g.condition).toContain('一争，二斗，三降，四伏');
    expect(g.condition).toContain('坐空则福轻');
  });

  it('一旬中睦集：年月日时共出一旬+探真歌', () => {
    const g = getMiaoxuanGeju('一旬中睦集')!;
    expect(g.condition).toContain('共出一旬');
    expect(g.condition).toContain('四位循环共一旬');
    expect(g.condition).toContain('金榜题名显二亲');
  });

  it('五行入垣：垣即墓库（金乙丑水壬辰木癸未火甲戌土丙辰）+印库不为鬼库', () => {
    const g = getMiaoxuanGeju('五行入垣')!;
    expect(g.condition).toContain('垣即墓库');
    expect(g.condition).toContain('金人乙丑');
    expect(g.condition).toContain('水人壬辰');
    expect(g.condition).toContain('木人癸未');
    expect(g.condition).toContain('火人甲戌');
    expect(g.condition).toContain('土人丙辰');
    expect(g.condition).toContain('不为鬼库');
    expect(g.variantNotes).toContain('魁星入垣');
  });

  it('水火既济：火上年月水日时（干为上下说被原文明斥为谬）', () => {
    const g = getMiaoxuanGeju('水火既济')!;
    expect(g.condition).toContain('火之性炎上');
    expect(g.condition).toContain('水之性润下');
    expect(g.condition).toContain('盖上者年月，下者日时');
    expect(g.condition).toContain('则谬矣');
    expect(g.variantNotes).toContain('戊子丙午既济');
  });

  it('兔入月宫：卯年亲己未月宫+夜明+辛卯玉兔', () => {
    const g = getMiaoxuanGeju('兔入月宫')!;
    expect(g.condition).toContain('卯之肖为兔');
    expect(g.condition).toContain('己未是为月之宫');
    expect(g.condition).toContain('己未生人得卯时亦可借用');
    expect(g.condition).toContain('亦须要辛卯');
    expect(g.inputDeps).toContain('昼夜');
  });

  it('云腾雨施：丙子壬子（云）↔丙午丁未（雨）互见+秋月最奇', () => {
    const g = getMiaoxuanGeju('云腾雨施')!;
    expect(g.condition).toContain('丙子壬子为云');
    expect(g.condition).toContain('丙午丁未为雨');
    expect(g.condition).toContain('惟秋月得之者为最奇');
    expect(g.inputDeps).toContain('月令');
  });
});

describe('B284 诚实化依赖标注', () => {
  it('昼夜依赖格新增兔入月宫（金柜藏珠为禄马藏辰无昼夜依赖）', () => {
    const m = listMiaoxuanGejuByDeps('昼夜').map((g) => g.name);
    expect(m).toContain('兔入月宫');
    expect(m).not.toContain('金柜藏珠');
  });

  it('月令依赖格新增凤舞顺风/云腾雨施', () => {
    const m = listMiaoxuanGejuByDeps('月令').map((g) => g.name);
    expect(m).toContain('凤舞顺风');
    expect(m).toContain('云腾雨施');
  });

  it('时柱依赖格新增虎卧凤阙/鱼跃龙池/金柜藏珠', () => {
    const m = listMiaoxuanGejuByDeps('时柱').map((g) => g.name);
    for (const name of ['虎卧凤阙', '鱼跃龙池', '金柜藏珠']) {
      expect(m, `缺 ${name}`).toContain(name);
    }
  });
});
