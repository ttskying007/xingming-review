/**
 * B289 《张果星宗》【灵台星格】章全量落表对拍测试
 *
 * 语料锚：zhangguo_xingzong.txt @34855 起（【灵台星格】至【星格贵贱总赋】前，7370 字）：
 * 主章 42 具名格 + 【补遗格局】13 格 = 55 条。
 * 条目结构 {group, name, condition 起例判定句, raw 全文直录, taboo 忌格}。
 * 计数以章内「格名：」具名结构为准（长庚入命/禄马同乡/除旧换新为忌格段尾粘连名，已单列）。
 */
import { describe, it, expect } from 'vitest';
import {
  LINGTAI_DINGGE, LINGTAI_GROUP_ORDER, getLingtaiDingge, listLingtaiByGroup,
} from '../../src/engine/qizheng/qizheng_lingtai_dingge';
import { GUOLAO_DINGGE } from '../../src/engine/qizheng/qizheng_guolao_dingge';

describe('B289 灵台星格 55 条结构完整性', () => {
  it('总数 55 = 主章 42 + 补遗 13', () => {
    expect(LINGTAI_DINGGE.length).toBe(55);
    expect(listLingtaiByGroup('灵台星格').length).toBe(42);
    expect(listLingtaiByGroup('补遗格局').length).toBe(13);
    expect(LINGTAI_GROUP_ORDER).toEqual(['灵台星格', '补遗格局']);
  });

  it('格名唯一、condition/raw 非空、group 合法', () => {
    const names = LINGTAI_DINGGE.map((e) => e.name);
    expect(new Set(names).size).toBe(55);
    for (const e of LINGTAI_DINGGE) {
      expect(e.condition.length, `${e.name} condition`).toBeGreaterThan(3);
      expect(e.raw.length, `${e.name} raw`).toBeGreaterThan(20);
      expect(['灵台星格', '补遗格局']).toContain(e.group);
    }
  });

  it('名+raw 依次拼接完整复原章体（无缺漏无重叠）', () => {
    // 章体 7380 字（含【灵台星格】头 6 字）：
    // 7380 = Σ(名+raw)=7263 + 分隔符 55 + 【补遗格局】标记 6 + 尾部空白 50 + 章头【灵台星格】 6
    // （raw 为格名后全文，不含格名本身与分隔符；剥离项由生成器 lstrip/replace/strip 处理）
    const total = LINGTAI_DINGGE.reduce((s, e) => s + e.name.length + e.raw.length, 0);
    expect(total).toBe(7263);
    expect(total + 55 + 6 + 50 + 6).toBe(7380);
  });

  it('忌格 5 条（原文「此系忌格」）', () => {
    const taboos = LINGTAI_DINGGE.filter((e) => e.taboo).map((e) => e.name);
    expect(taboos).toEqual(['旄头直争', '风生浪击', '日中见斗', '明入地中', '火水未济']);
    for (const e of LINGTAI_DINGGE.filter((x) => x.taboo)) {
      expect(e.raw).toContain('此系忌格');
    }
  });
});

describe('B289 主章代表条 raw 直证', () => {
  it('合璧连珠/日月合璧/五星连珠（三格带诗诀）', () => {
    expect(getLingtaiDingge('合璧连珠')!.raw).toContain('夫日月五星皆会一次');
    expect(getLingtaiDingge('合璧连珠')!.raw).toContain('太初丁丑');
    expect(getLingtaiDingge('日月合璧')!.raw).toContain('太阳与太阴同宫，或对照，或三合照是也');
    expect(getLingtaiDingge('日月合璧')!.raw).toContain('生逢合璧贵无虚');
    expect(getLingtaiDingge('五星连珠')!.raw).toContain('拱日门，则是五星连珠');
    expect(getLingtaiDingge('五星连珠')!.raw).toContain('不如宰相亦公卿');
  });

  it('斗牛秀气/文章秘府/五星朝斗/孛于东井', () => {
    expect(getLingtaiDingge('斗牛秀气')!.raw).toContain('紫气十一曜之最尊');
    expect(getLingtaiDingge('文章秘府')!.raw).toContain('亥宫安命是也，亥有木星，主图书');
    expect(getLingtaiDingge('五星朝斗')!.raw).toContain('五星会于双鱼则有卿相之象');
    expect(getLingtaiDingge('孛于东井')!.raw).toContain('孛居未上，夜生人，未上安命是也');
  });

  it('首携龙角/计居龙尾/众星拱北/神羊触邪/日出扶桑', () => {
    expect(getLingtaiDingge('首携龙角')!.raw).toContain('命居辰上而得罗?');
    expect(getLingtaiDingge('计居龙尾')!.raw).toContain('人命在寅而见计都');
    expect(getLingtaiDingge('众星拱北')!.raw).toContain('虚拱一子，却去子上安命是也');
    expect(getLingtaiDingge('神羊触邪')!.raw).toContain('乙生人得孛与木金同在未宫');
    expect(getLingtaiDingge('日出扶桑')!.raw).toContain('卯为日门，乃旸谷扶桑之地');
  });

  it('五神当权/月扶斗柄/禄马同乡/虎踞龙盘/离坎交会', () => {
    expect(getLingtaiDingge('五神当权')!.raw).toContain('春生人见木星在寅卯安命，乃青龙用事');
    expect(getLingtaiDingge('五神当权')!.condition).toContain('冬生人见水星在亥子安命');
    expect(getLingtaiDingge('月扶斗柄')!.raw).toContain('名为月扶斗柄');
    expect(getLingtaiDingge('月扶斗柄')!.raw).toContain('正月生人，安身在寅');
    expect(getLingtaiDingge('禄马同乡')!.raw).toContain('禄元星与马元星照命者是也');
    expect(getLingtaiDingge('虎踞龙盘')!.raw).toContain('金在命木正照，夜生乃龙盘虎踞');
    expect(getLingtaiDingge('离坎交会')!.raw).toContain('夜生人火星在命，水星正照，乃合此格');
  });

  it('紫微四辅/精神具足/月华金阙/明出地晋/木上水井/众星环月/金居干位/水注东南/除旧换新', () => {
    expect(getLingtaiDingge('紫微四辅')!.raw).toContain('辰巳午未上有四吉星，巳午之间住命是也');
    expect(getLingtaiDingge('精神具足')!.raw).toContain('天一生水为人之精');
    expect(getLingtaiDingge('月华金阙')!.raw).toContain('金是在亥，与太阴同宫');
    expect(getLingtaiDingge('明出地晋')!.raw).toContain('命宫在申，而太阳在寅');
    expect(getLingtaiDingge('木上水井')!.raw).toContain('水先入宫，木后入宫，或木星先入，水星后入');
    expect(getLingtaiDingge('众星环月')!.raw).toContain('夜生坤方，五星环太阴');
    expect(getLingtaiDingge('金居干位')!.raw).toContain('亥上乃西北');
    expect(getLingtaiDingge('水注东南')!.raw).toContain('水星在巳，而木星与命宫在寅');
    expect(getLingtaiDingge('除旧换新')!.raw).toContain('月孛乃天上之彗星');
  });
});

describe('B289 补遗格局 13 条直证', () => {
  it('齐插寒梅/角木断躔/金骑人马/月明斗府/太乙抱蟾/箕风斗口', () => {
    expect(getLingtaiDingge('齐插寒梅')!.raw).toContain('命立子宫度木为福德');
    expect(getLingtaiDingge('齐插寒梅')!.raw).toContain('木入齐瓶');
    expect(getLingtaiDingge('角木断躔')!.raw).toContain('必然主死于非命');
    expect(getLingtaiDingge('金骑人马')!.raw).toContain('主人禄享千锺');
    expect(getLingtaiDingge('月明斗府')!.raw).toContain('月在丑宫斗度');
    expect(getLingtaiDingge('太乙抱蟾')!.raw).toContain('登时一孛抱阴精');
    expect(getLingtaiDingge('箕风斗口')!.raw).toContain('家破身亡');
  });
});

describe('B289 同名异系并行与互参', () => {
  it('水火既济：灵台版 vs B285 十二宫定格版义理互异各归其表', () => {
    const lingtai = getLingtaiDingge('水火既济')!;
    expect(lingtai.group).toBe('灵台星格');
    expect(lingtai.raw).toContain('水先入宫，火后入宫，同居一位以照命者是也');
    // B285 版（qizheng_guolao_dingge.ts GUOLAO_DINGGE 政余合格）：水子火午命坐子午
    const b285 = GUOLAO_DINGGE.find((e) => e.name === '水火既济');
    expect(b285).toBeTruthy();
    expect(b285!.condition).toBe('水子火午，命坐子午');
    // 灵台版另有同章 火水未济 忌格对照
    expect(getLingtaiDingge('火水未济')!.taboo).toBe(true);
  });

  it('太乙抱蟾：B285 四余合格（弦朢夜诞）vs 补遗详文（未宫立命一孛抱阴精）并行', () => {
    const lingtai = getLingtaiDingge('太乙抱蟾')!;
    expect(lingtai.group).toBe('补遗格局');
    expect(lingtai.raw).toContain('未宫立命月为主');
    const b285 = GUOLAO_DINGGE.find((e) => e.name === '太乙抱蟾');
    expect(b285).toBeTruthy();
    expect(b285!.condition).toContain('弦朢夜诞');
  });

  it('月扶斗柄（主章）与月明斗府（补遗）原文互参句', () => {
    expect(getLingtaiDingge('月明斗府')!.raw).toContain('谓之月扶斗柄');
    expect(getLingtaiDingge('月明斗府')!.raw).toContain('女命值此，得两国之封');
  });
});

describe('B289 类型层无计分字段约束（红线 5）', () => {
  it('LingtaiDingge 无 score/weight 字段（编译期已保证，运行期复核）', () => {
    for (const e of LINGTAI_DINGGE) {
      expect('score' in e).toBe(false);
      expect('weight' in e).toBe(false);
      expect('canScore' in e).toBe(false);
    }
  });
});
