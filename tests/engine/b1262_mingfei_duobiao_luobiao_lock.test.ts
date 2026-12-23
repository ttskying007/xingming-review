/**
 * B1262 — 协纪·一行经鸣吠双日表勘正落表锁（j053 鸣吠勘正 / j054 鸣吠对落表）
 *
 * 语料：docs/gj/txt/xieji_bianfang.txt 义例引一行经：
 *  - 「鸣吠日者庚午壬申癸酉壬午甲申乙酉庚寅丙申丁酉壬寅丙午己酉庚申辛酉也」——五性安葬之辰
 *    （得金鸡鸣玉犬吠），大葬日，14 日。
 *  - 「鸣吠对日者丙寅丁卯丙子辛卯甲午庚子癸卯壬子甲寅乙卯也」——用之破土斩草，小葬日，10 日。
 *  - 考原按语：「甲午日虽不用为鸣吠然其对冲庚子可用为鸣吠对也…惟甲午疑应作甲子盖甲子本与
 *    庚午对冲」——异说登记，正文一行经为准。
 *
 * 勘正内容：
 *  1. j053 鸣吠：B975 旧「月支顺行二位（寅→辰、卯→巳…）」无古籍锚（宫层自我复制系误推）→
 *     勘正为一行经 14 日干支日表（日柱口径），与 date_selection/mingfei.ts MINGFEI_DAYS 互锁；
 *     宫层 calculatePalaceShensha 顺行表同步废置（B619/B620 先例）。
 *  2. j054 鸣吠对：na → custom:mingfeidui（一行经 10 日表，日柱口径）。
 *  3. j036 不将：B988 表与协纪历例十二月逐日全表对拍全合（B1262 复核；八月「癸己」刻本讹字
 *     B265 校勘「癸卯」成立），从 C 类待取证名单移除。
 * 快照：na 121→120、alias 6、total 358、可算 237→238。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { MINGFEI_DAYS, MINGFEIDUI_DAYS, getMingfeiKind } from '../../src/engine/date_selection/mingfei.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const DAY14 = ['庚午', '壬申', '癸酉', '壬午', '甲申', '乙酉', '庚寅', '丙申', '丁酉', '壬寅', '丙午', '己酉', '庚申', '辛酉'];
const DUIDAY10 = ['丙寅', '丁卯', '丙子', '辛卯', '甲午', '庚子', '癸卯', '壬子', '甲寅', '乙卯'];

const mk = (dayGz: string) => ({
  yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '子',
  dayGan: dayGz[0], dayZhi: dayGz[1], hourGan: '甲', hourZhi: '子',
} as never);

const has = (dayGz: string, name: string) =>
  calcShensha(mk(dayGz)).some((r) => r.name === name && r.trigger.includes('日柱'));

describe('B1262 鸣吠双日表勘正落表', () => {
  it('j053 鸣吠＝custom:mingfei 日柱 14 日表逐字', () => {
    const d = SHENSHA_LIB.find((e) => e.id === 'j053')!;
    expect(d.method).toBe('custom:mingfei');
    expect(d.base).toBe('日柱');
    for (const gz of DAY14) expect(has(gz, '鸣吠'), `鸣吠 ${gz}`).toBe(true);
    for (const gz of ['甲子', '丙寅', '乙卯', '戊辰']) expect(has(gz, '鸣吠'), `非鸣吠 ${gz}`).toBe(false);
  });

  it('j054 鸣吠对＝custom:mingfeidui 日柱 10 日表逐字', () => {
    const d = SHENSHA_LIB.find((e) => e.id === 'j054')!;
    expect(d.method).toBe('custom:mingfeidui');
    expect(d.base).toBe('日柱');
    for (const gz of DUIDAY10) expect(has(gz, '鸣吠对'), `鸣吠对 ${gz}`).toBe(true);
    for (const gz of ['甲子', '己丑', '庚午', '辛酉']) expect(has(gz, '鸣吠对'), `非鸣吠对 ${gz}`).toBe(false);
  });

  it('考原律：鸣吠对与鸣吠干同支冲（己丑孤例无对冲）；异说甲午/甲子登记', () => {
    // 正文表内 甲午∈鸣吠对、甲子∉——按一行经正文；考原疑甲午应作甲子照录为异说
    expect(DUIDAY10).toContain('甲午');
    expect(DUIDAY10).not.toContain('甲子');
    expect(read('src/engine/bazi/shensha_lib.ts')).toContain('甲午疑应作甲子');
  });

  it('两域互锁：bazi calc 判定 ⇔ date_selection getMingfeiKind 逐字一致（B640 防漂移）', () => {
    const all60: string[] = [];
    const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const ZHIS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    for (let i = 0; i < 60; i++) all60.push(GANS[i % 10] + ZHIS[i % 12]);
    for (const gz of all60) {
      const kind = getMingfeiKind(gz);
      expect(has(gz, '鸣吠'), `鸣吠互锁 ${gz}`).toBe(kind === 'mingfei');
      expect(has(gz, '鸣吠对'), `鸣吠对互锁 ${gz}`).toBe(kind === 'mingfeidui');
    }
    expect([...MINGFEI_DAYS]).toEqual(DAY14);
    expect([...MINGFEIDUI_DAYS]).toEqual(DUIDAY10);
  });

  it('j036 不将（B988 表）与协纪历例对拍维持——C 类名单移除', () => {
    const lib = read('src/engine/bazi/shensha_lib.ts');
    expect(lib).toContain('j036 不将已由 B988');
    expect(SHENSHA_LIB.find((e) => e.id === 'j036')!.method).toBe('custom:bujiang');
  });

  it('快照：total 375 / na 101 / alias 7 / 可算 268（B3023 统一世代）', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((e) => e.method === 'na').length).toBe(101);
    expect(SHENSHA_LIB.filter((e) => e.method.startsWith('alias:')).length).toBe(7);
    expect(SHENSHA_LIB.filter((e) => e.method !== 'na' && !e.method.startsWith('alias:')).length).toBe(268); // B3023 世代同步（非别名非na）
  });

  it('calc 头注计数同步（B1364 同步：na=101 / 259 条）', () => {
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('na=101 歌诀待补');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
