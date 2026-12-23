// ════════════════════════════════════════════════════════════════════
// B385 七政宫级庙旺表（qizheng_miao_table.ts）语证对拍
// ════════════════════════════════════════════════════════════════════
// 锚定：《张果星宗》喜宫歌段 @166700-167700 与《星学大成》星曜喜宫歌 @6379
// 双源逐句互证；本批为有界实装（纯新增查询表，零现有行为接线）。
import { describe, expect, it } from 'vitest';
import {
  DACHENG_XIGONG_ANCHOR,
  QIZHENG_MIAO_VERSES,
  XIAOJIAN_MIAO_WANG_ANCHOR,
  XIAOJIAN_ZHENGMIAO_TAIL_ANCHOR,
  XINGDU_NU_ANCHOR,
  XINGDU_NU_ENTRIES,
  XINGDU_NU_PALACE_ANCHOR,
  XINGDU_NU_VARIANT_ANCHOR,
  getMansionNameAt,
  getXingduNuMansions,
  isInXingduNu,
  ZHANGGUO_XIGONG_ANCHOR,
  getMiaoPalaces,
  isInMiaoPalace,
} from '../../src/engine/qizheng/qizheng_miao_table';
import { MANSION_CONFIG, getMansionFrameOffset } from '../../src/engine/mansion_config';

describe('B385 宫级庙旺表·语证锚定', () => {
  it('双源锚文本在位且互含关键句', () => {
    expect(ZHANGGUO_XIGONG_ANCHOR).toContain('土丑罗寅火卯中');
    expect(DACHENG_XIGONG_ANCHOR).toContain('土丑罗寅火卯中');
    expect(ZHANGGUO_XIGONG_ANCHOR).toContain('日月戌上云入庙');
    expect(DACHENG_XIGONG_ANCHOR).toContain('日月戌方云入庙');
  });

  it('五歌诀齐备（入庙/乘旺/乐宫/喜宫/殿垣）', () => {
    expect(QIZHENG_MIAO_VERSES.map((v) => v.key)).toEqual([
      'rumiao', 'chengwang', 'legong', 'xigong', 'dianyuan',
    ]);
  });
});

describe('B385 入庙表逐曜对拍（张果原文直锚）', () => {
  // 「欲识星辰入庙宫，土丑罗寅火卯中，金在辰宫计在巳，水罗午位总招荣，
  //   孛星惟向未宫取，紫气申宫总一同，日月戌上云入庙，计都木亥尽亨通。」
  it('七政四余逐曜位次', () => {
    expect(getMiaoPalaces('土星', 'rumiao')).toEqual(['丑']);
    expect(getMiaoPalaces('罗睺', 'rumiao')).toEqual(['寅', '午']);
    expect(getMiaoPalaces('火星', 'rumiao')).toEqual(['卯']);
    expect(getMiaoPalaces('金星', 'rumiao')).toEqual(['辰']);
    expect(getMiaoPalaces('计都', 'rumiao')).toEqual(['巳', '亥']);
    expect(getMiaoPalaces('水星', 'rumiao')).toEqual(['午']);
    expect(getMiaoPalaces('月孛', 'rumiao')).toEqual(['未']);
    expect(getMiaoPalaces('紫气', 'rumiao')).toEqual(['申']);
    expect(getMiaoPalaces('太阳', 'rumiao')).toEqual(['戌']);
    expect(getMiaoPalaces('太阴', 'rumiao')).toEqual(['戌']);
    expect(getMiaoPalaces('木星', 'rumiao')).toEqual(['亥']);
  });
});

describe('B385 乘旺表逐曜对拍（张果原文直锚）', () => {
  // 「更有诸星乘旺方，水子火丑孛寅当，土罗计星卯中旺，辰宫土宿主荣昌，
  //   水日巳宫金到午，木居未上紫申方，太阴在酉太阳戌，金木之星亥上藏。」
  it('逐曜位次', () => {
    expect(getMiaoPalaces('水星', 'chengwang')).toEqual(['子', '巳']);
    expect(getMiaoPalaces('火星', 'chengwang')).toEqual(['丑']);
    expect(getMiaoPalaces('月孛', 'chengwang')).toEqual(['寅']);
    expect(getMiaoPalaces('土星', 'chengwang')).toEqual(['卯', '辰']);
    expect(getMiaoPalaces('罗睺', 'chengwang')).toEqual(['卯']);
    expect(getMiaoPalaces('计都', 'chengwang')).toEqual(['卯']);
    expect(getMiaoPalaces('太阳', 'chengwang')).toEqual(['巳', '戌']);
    expect(getMiaoPalaces('金星', 'chengwang')).toEqual(['午', '亥']);
    expect(getMiaoPalaces('木星', 'chengwang')).toEqual(['未', '亥']);
    expect(getMiaoPalaces('紫气', 'chengwang')).toEqual(['申']);
    expect(getMiaoPalaces('太阴', 'chengwang')).toEqual(['酉']);
  });
});

describe('B385 乐宫/殿垣/喜宫对拍', () => {
  it('乐宫五星日月（双源）+ 四余单源标注', () => {
    expect(getMiaoPalaces('土星', 'legong')).toEqual(['子', '丑']);
    expect(getMiaoPalaces('木星', 'legong')).toEqual(['寅', '亥']);
    expect(getMiaoPalaces('火星', 'legong')).toEqual(['卯', '戌']);
    expect(getMiaoPalaces('金星', 'legong')).toEqual(['辰', '酉']);
    expect(getMiaoPalaces('水星', 'legong')).toEqual(['巳', '申']);
    expect(getMiaoPalaces('太阳', 'legong')).toEqual(['午']);
    expect(getMiaoPalaces('太阴', 'legong')).toEqual(['未']);
    const luo = QIZHENG_MIAO_VERSES.find((v) => v.key === 'legong')!
      .entries.find((e) => e.star === '罗睺')!;
    expect(luo.palaces).toEqual(['午']);
    expect(luo.source).toBe('dacheng'); // B 单源诚实标注
  });

  it('喜宫月位异文照录（A 月卯 / B 月亥，不硬断）', () => {
    const yue = QIZHENG_MIAO_VERSES.find((v) => v.key === 'xigong')!
      .entries.find((e) => e.star === '太阴')!;
    expect(yue.source).toBe('zhangguo');
    expect(yue.note).toContain('月亥');
    expect(yue.palaces).toEqual(['卯']);
  });

  it('殿垣局三组四正（双源）', () => {
    for (const s of ['太阳', '太阴', '土星']) {
      expect(getMiaoPalaces(s, 'dianyuan')).toEqual(['子', '午', '卯', '酉']);
    }
    expect(getMiaoPalaces('木星', 'dianyuan')).toEqual(['辰', '戌', '丑', '未']);
    expect(getMiaoPalaces('水星', 'dianyuan')).toEqual(['寅', '申', '巳', '亥']);
    expect(getMiaoPalaces('火星', 'dianyuan')).toEqual(['寅', '申', '巳', '亥']);
    expect(getMiaoPalaces('罗睺', 'dianyuan')).toEqual(['卯', '酉']);
    expect(getMiaoPalaces('计都', 'dianyuan')).toEqual(['卯', '酉']);
    expect(getMiaoPalaces('月孛', 'dianyuan')).toEqual(['寅', '申']);
    expect(getMiaoPalaces('紫气', 'dianyuan')).toEqual(['寅', '申']);
  });
});

describe('B385 查询函数行为', () => {
  it('isInMiaoPalace 命中与未命中', () => {
    expect(isInMiaoPalace('罗睺', '寅', 'rumiao')).toBe(true);
    expect(isInMiaoPalace('罗睺', '午', 'rumiao')).toBe(true);
    expect(isInMiaoPalace('罗睺', '丑', 'rumiao')).toBe(false);
    expect(isInMiaoPalace('不存在', '子', 'rumiao')).toBe(false);
    expect(getMiaoPalaces('不存在', 'rumiao')).toBeUndefined();
  });

  it('全部条目地支合法且双源歌诀原文非空', () => {
    const BRANCHES = new Set(['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']);
    for (const v of QIZHENG_MIAO_VERSES) {
      expect(v.zhangguoText.length).toBeGreaterThan(10);
      expect(v.dachengText.length).toBeGreaterThan(10);
      for (const e of v.entries) {
        for (const p of e.palaces) expect(BRANCHES.has(p)).toBe(true);
      }
    }
  });
});

// ============================================================
// B391 霄鉴经第三源审计（零行为改动：注记+异文照录）
// ============================================================
describe('B391 星辰霄鉴经第三源（@260903/@282418/@297382）', () => {
  it('霄鉴锚文本落表（旺列+正庙列）', () => {
    expect(XIAOJIAN_MIAO_WANG_ANCHOR).toContain('旺者日戌月酉金亥木未水巳火丑土辰');
    expect(XIAOJIAN_MIAO_WANG_ANCHOR).toContain('紫亥孛未罗寅计巳');
    expect(XIAOJIAN_MIAO_WANG_ANCHOR).toContain('正庙者日戌月戌金辰');
  });

  it('入庙歌孛未三处霄鉴印证注记', () => {
    const rumiao = QIZHENG_MIAO_VERSES.find((v) => v.key === 'rumiao')!;
    const bo = rumiao.entries.find((e) => e.star === '月孛')!;
    expect(bo.palaces).toEqual(['未']);
    expect(bo.note).toContain('鹑首');
    expect(bo.note).toContain('@297382');
    const qi = rumiao.entries.find((e) => e.star === '紫气')!;
    expect(qi.palaces).toEqual(['申']);
    expect(qi.note).toContain('实沈');
  });

  it('乘旺歌四余异文照录不仲裁（霄鉴孛未罗寅计巳紫亥）', () => {
    const cw = QIZHENG_MIAO_VERSES.find((v) => v.key === 'chengwang')!;
    // 原值维持不动
    expect(cw.entries.find((e) => e.star === '月孛')!.palaces).toEqual(['寅']);
    expect(cw.entries.find((e) => e.star === '罗睺')!.palaces).toEqual(['卯']);
    expect(cw.entries.find((e) => e.star === '计都')!.palaces).toEqual(['卯']);
    expect(cw.entries.find((e) => e.star === '紫气')!.palaces).toEqual(['申']);
    // 异文注记存在
    expect(cw.entries.find((e) => e.star === '月孛')!.note).toContain('霄鉴');
    expect(cw.entries.find((e) => e.star === '罗睺')!.note).toContain('霄鉴');
    // 七政五星被霄鉴印证的注记
    expect(cw.entries.find((e) => e.star === '火星')!.note).toContain('印证');
    expect(cw.entries.find((e) => e.star === '太阴')!.note).toContain('印证');
  });
});

describe('B393 霄鉴正庙列系统对拍（@282418）', () => {
  const rumiao = QIZHENG_MIAO_VERSES.find((v) => v.key === 'rumiao')!;
  it('正庙列尾段锚文本（讨戌疑讹照录）', () => {
    expect(XIAOJIAN_ZHENGMIAO_TAIL_ANCHOR).toContain('紫丑孛未罗午讨戌');
    expect(XIAOJIAN_ZHENGMIAO_TAIL_ANCHOR).toContain('迟留');
  });
  it('正庙列与入庙歌重合星注记（日戌/月戌/孛未/罗午）', () => {
    expect(rumiao.entries.find((e) => e.star === '太阳')!.note).toContain('正庙列日戌');
    expect(rumiao.entries.find((e) => e.star === '太阴')!.note).toContain('正庙列月戌');
    expect(rumiao.entries.find((e) => e.star === '月孛')!.note).toContain('@282418');
  });
  it('正庙列异文注记（紫丑/水亥/计戌疑讹）', () => {
    expect(rumiao.entries.find((e) => e.star === '紫气')!.note).toContain('紫丑');
    expect(rumiao.entries.find((e) => e.star === '水星')!.note).toContain('水亥');
    expect(rumiao.entries.find((e) => e.star === '计都')!.note).toContain('计戌形讹');
  });
  it('原值维持不动（零行为改动）', () => {
    expect(rumiao.entries.find((e) => e.star === '紫气')!.palaces).toEqual(['申']);
    expect(rumiao.entries.find((e) => e.star === '水星')!.palaces).toEqual(['午']);
    expect(rumiao.entries.find((e) => e.star === '计都')!.palaces).toEqual(['巳', '亥']);
  });
});

describe('B395 星度怒表（宿度级五怒）·语证对拍', () => {
  it('度级怒锚句在位（五星逐句）', () => {
    expect(XINGDU_NU_ANCHOR).toContain('金星不喜躔尾宿荣华太过终受辱');
    expect(XINGDU_NU_ANCHOR).toContain('土星到轸不为良害义伤廉遭法戮');
    expect(XINGDU_NU_ANCHOR).toContain('岁星不欲经行女罔法奸邪难制御');
    expect(XINGDU_NU_ANCHOR).toContain('火星度昴祸偏多子告父愆臣反主');
    expect(XINGDU_NU_ANCHOR).toContain('水星最怒奎戌度日月相同非曰怒');
  });

  it('表值与原文锚逐句一致（五星五宿）', () => {
    expect(XINGDU_NU_ENTRIES.find((e) => e.star === '金星')!.mansions).toEqual(['尾']);
    expect(XINGDU_NU_ENTRIES.find((e) => e.star === '土星')!.mansions).toEqual(['轸']);
    expect(XINGDU_NU_ENTRIES.find((e) => e.star === '木星')!.mansions).toEqual(['女']);
    expect(XINGDU_NU_ENTRIES.find((e) => e.star === '火星')!.mansions).toEqual(['昴']);
    expect(XINGDU_NU_ENTRIES.find((e) => e.star === '水星')!.mansions).toEqual(['奎']);
    expect(XINGDU_NU_ENTRIES).toHaveLength(5); // 日月四余无度级怒语证，不臆补
  });

  it('无度级怒语证的星返回 undefined（查询函数边界）', () => {
    expect(getXingduNuMansions('太阳')).toBeUndefined();
    expect(getXingduNuMansions('太阴')).toBeUndefined();
    expect(getXingduNuMansions('罗睺')).toBeUndefined();
    expect(getXingduNuMansions('计都')).toBeUndefined();
    expect(getXingduNuMansions('月孛')).toBeUndefined();
    expect(getXingduNuMansions('紫气')).toBeUndefined();
    expect(getXingduNuMansions('金星')).toEqual(['尾']);
  });

  it('宫级怒宫歌锚在位；宿级怒宫与 STAR_FALL 口径同宫（层级自洽）', () => {
    expect(XINGDU_NU_PALACE_ANCHOR).toContain('火烧牛角水漂羊土埋双女命寻常');
    expect(XINGDU_NU_PALACE_ANCHOR).toContain('木打宝瓶须粉碎金骑人马实恓惶');
    // 宿级怒宿应落其宫级怒宫内（尾→寅/女→子/昴→酉/奎→戌/轸→巳）
    const pairs: Array<[string, string]> = [['金星', '寅'], ['土星', '巳'], ['木星', '子'], ['火星', '酉'], ['水星', '戌']];
    for (const [star, palace] of pairs) {
      expect(XINGDU_NU_ENTRIES.find((e) => e.star === star)!.palace).toBe(palace);
    }
  });

  it('异文锚照录（讹脱不仲裁）：「遭水被漂流」句主语缺位', () => {
    expect(XINGDU_NU_VARIANT_ANCHOR).toContain('金怕卯戌娄遭水被漂流土嫌巳');
    expect(XINGDU_NU_VARIANT_ANCHOR).toContain('火到大梁尽焚灸');
    // 异文照录，不据此改主表（金主表仍单宿尾，异文卯戌娄仅登记）
    expect(XINGDU_NU_ENTRIES.find((e) => e.star === '金星')!.mansions).toEqual(['尾']);
  });

  it('getMansionNameAt/isInXingduNu：B396 框架锚修复后绝对黄经入宿', () => {
    // ★ 天文锚：角宿距星 Spica J2000 黄经 203.841° → 角宿段起点，且在辰宫（寿星之次）
    expect(getMansionNameAt(203.841)).toBe('角');
    expect(getMansionNameAt(208.841)).toBe('角'); // 角宿内 5 度
    expect(getMansionNameAt(215.841)).toBe('亢'); // 亢宿段起点 204+12=216.841？
    // 旣内自洽对拍（宿内段）：尾 260.841 / 昴 52.841 / 轸 182.841 / 奎 9.841
    expect(getMansionNameAt(260.841)).toBe('尾');   // arc 57 → 尾 48-66
    expect(getMansionNameAt(52.841)).toBe('昴');    // arc 209 → 昴 209-220
    expect(getMansionNameAt(182.841)).toBe('轸');   // arc 339 → 轸 339-360
    expect(getMansionNameAt(9.841)).toBe('奎');     // arc 166 → 奎 166-182
    expect(getMansionNameAt(203.841 - 0.001)).toBe('轸'); // 轸段末（跨宿界）
    expect(getMansionNameAt(0)).toBe('室');        // 绝对 0° = 室宿段（角宿起点 203.841）
    // isInXingduNu：金星绝对黄经 260.841（尾宿段）→ true
    expect(isInXingduNu('金星', 260.841)).toBe(true);
    expect(isInXingduNu('金星', 52.841)).toBe(false);
    expect(isInXingduNu('太阳', 260.841)).toBe(false); // 无度级怒语证
    // 旧错误口径（直配累计弧）下 5° 会误判角宿；修复后为壁宿
    expect(getMansionNameAt(5)).toBe('壁');
  });

  it('B396 双锚闭合：过宫歌十二锚（宋代历元）与 Spica 岁差链', () => {
    const segs: Record<string, number> = { 氐: 21, 尾: 48, 斗: 75, 女: 104, 危: 124, 奎: 166, 胃: 194, 毕: 220, 井: 247, 柳: 281, 张: 302, 轸: 339 };
    // 过宫歌：「氐一过卯尾三寅斗三丑女一度过子危十二亥奎一入戌胃三酉毕六申井八过未柳三午张十四巳轸九辰」
    const anchors: Array<[string, number, string, number]> = [
      ['氐', 1, '卯', 210], ['尾', 3, '寅', 240], ['斗', 3, '丑', 270], ['女', 1, '子', 300],
      ['危', 12, '亥', 330], ['奎', 1, '戌', 0], ['胃', 3, '酉', 30], ['毕', 6, '申', 60],
      ['井', 8, '未', 90], ['柳', 3, '午', 120], ['张', 14, '巳', 150], ['轸', 9, '辰', 180],
    ];
    // 《三辰通载》宋代（约 1250 年）历元 jd → K_song
    const songJd = 2451545.0 + (1250 - 2000) * 365.25;
    const kSong = getMansionFrameOffset(songJd); // ≈193.36
    for (const [name, k, palace, palaceStart] of anchors) {
      const kImplied = ((palaceStart - segs[name] - k) % 360 + 360) % 360;
      expect(Math.abs(kImplied - kSong), `锚 ${name}${k}${palace}: implied=${kImplied.toFixed(1)} vs K_song=${kSong.toFixed(1)}`).toBeLessThanOrEqual(6);
    }
    // 岁差链：K(1250)≈193.4 → K(2000)=203.841 → K(2050)≈204.54
    expect(kSong).toBeGreaterThan(191);
    expect(kSong).toBeLessThan(196);
    expect(getMansionFrameOffset()).toBeCloseTo(203.841, 3);
    expect(getMansionFrameOffset(2451545.0 + 50 * 365.25)).toBeCloseTo(203.841 + 0.0139694 * 50, 2);
  });

  it('B396 宫宿自洽（J2000 现代历元，古籍恒真关系修复后成立）：怒宿落其宫级怒宫', () => {
    const list = MANSION_CONFIG.CLASSICAL_LIMIT;
    const startOf = (n: string) => list.find((m) => m.name === n)!.startArc;
    const palaceOf = (lon: number) => ["戌", "酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑", "子", "亥"][Math.floor((((lon % 360) + 360) % 360) / 30)];
    // 旣在寅（金骑人马）/女在子（木打宝瓶）/昴在酉（火烧牛角）/奎在戌（水漂羊）
    expect(palaceOf(startOf('尾') + getMansionFrameOffset())).toBe('寅');
    expect(palaceOf(startOf('女') + getMansionFrameOffset())).toBe('子');
    expect(palaceOf(startOf('昴') + getMansionFrameOffset())).toBe('酉');
    expect(palaceOf(startOf('奎') + getMansionFrameOffset())).toBe('戌');
    expect(palaceOf(startOf('斗') + getMansionFrameOffset())).toBe('丑'); // 斗在丑
    // 旧错误口径下尾宿 48-66° 落酉宫≠怒宫寅，古籍宫宿对应被破坏；修复后恢复
  });
});
