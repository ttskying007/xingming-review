/**
 * B1298 命海全编卷二「二十八宿所屬宫度詩」（琴堂派度主）vs 引擎果老标准度主派别分歧归档锁
 *
 * 语源：《新刻星平總會命海全編》卷二（識典古籍 HY1442 chapter 1kzxvbi3nedr8，
 * B1297 jina 代理整卷保真落盘 docs/gj/txt/minghai_quanbian_juan2.txt）。
 * 歌诀明言「二十八宿度主定人命當論宫，當論度，又以月令推論」——即琴堂派按
 * 宫位/季节/昼夜三重条件定度主，与引擎 mansion_config 采用的果老通行标准
 * （每宿单一五行）为**两个不同派别**。
 *
 * 红线裁定（红线 4）：引擎维持果老标准；本锁仅归档琴堂异读，禁止静默混装。
 * 若未来实现琴堂度主选项，须以本锁表为对照基准并新增独立实现。
 */
import { describe, expect, it } from 'vitest';
import { resolveMansionSystem } from '../../src/engine/mansion_config';

/** 琴堂派度主异读表（照录原文，OCR 讹字照录：士=土、書夜=昼夜、典=与） */
const QINTANG_DIVERGENT: Record<
  string,
  { qintang: string; evidence: string; engineStandard: string }
> = {
  角: { qintang: '木（春）/金（秋）', evidence: '角木之度本居辰，春則木兮秋則金', engineStandard: '木' },
  氐: { qintang: '土（四季）/火（余时）', evidence: '四季氐宫作土看，餘時只把火相參', engineStandard: '土' },
  心: { qintang: '火（昼）/月（夜）', evidence: '心度元來屬卯宫，晝生亦與火相同。夜間是月君須記', engineStandard: '月' },
  尾: { qintang: '火；入寅作木', evidence: '尾四度兮皆屬火，入到寅宫作木推', engineStandard: '火' },
  斗: { qintang: '寅真木/丑木土；春木余时四季土', evidence: '斗四寅兮是真木，丑宫木土兩相關。餘時四季皆言土，惟有春生作木看', engineStandard: '木' },
  牛: { qintang: '土', evidence: '牛星原不是真星，躔在丑宫變土星', engineStandard: '金' },
  虚: { qintang: '土', evidence: '虚躔是土報君知', engineStandard: '日' },
  危: { qintang: '土（昼/四季）；十二度后=月（夜）', evidence: '危度土一般，十二度後太陰看。若生四季皆言土……四季之晝，以土論，夜生論月', engineStandard: '月' },
  室: { qintang: '木', evidence: '室十八度皆屬木', engineStandard: '火' },
  娄: { qintang: '土/火（非金星）', evidence: '娄宫戌土正宫神，不是金星是火星', engineStandard: '金' },
  昴: { qintang: '金', evidence: '昴爲金宿奠胡傳', engineStandard: '日' },
  毕: { qintang: '金（昼）/月（夜）', evidence: '畢六度兮酉畫金，夜月不類同申宫', engineStandard: '月' },
  觜: { qintang: '水', evidence: '觜半度兮位在申……祝君只把水爲主', engineStandard: '火' },
  鬼: { qintang: '太阴', evidence: '鬼宿元來屬太陰，不分晝夜明', engineStandard: '金' },
  张: { qintang: '昼阳/夜月', evidence: '張月鹿兮居午垣，晝陽夜月兩般專', engineStandard: '月' },
};

/** 琴堂与引擎一致之宿（抽查锚） */
const QINTANG_AGREE: Array<{ name: string; evidence: string; engineStandard: string }> = [
  { name: '房', evidence: '房日元是火宫神（=日）', engineStandard: '日' },
  { name: '奎', evidence: '奎二亥宫直木星', engineStandard: '木' },
  { name: '胃', evidence: '胃四度兮皆屬土', engineStandard: '土' },
  { name: '参', evidence: '參躔是水在陰陽', engineStandard: '水' },
  { name: '井', evidence: '井九度兮皆屬木', engineStandard: '木' },
  { name: '柳', evidence: '柳度分躔午未宫，兩宫土論總相同', engineStandard: '土' },
  { name: '星', evidence: '星日馬宫君正殿', engineStandard: '日' },
  { name: '翼', evidence: '雙女垣中圍火蛇', engineStandard: '火' },
];

const findMansion = (name: string) =>
  resolveMansionSystem('CLASSICAL_LIMIT').find((m) => m.name === name);

describe('B1298 琴堂度主派别分歧归档锁（命海全编卷二 vs 果老标准）', () => {
  it('引擎度主表维持果老标准（琴堂异读宿不混装）', () => {
    for (const [name, rec] of Object.entries(QINTANG_DIVERGENT)) {
      const m = findMansion(name);
      expect(m, `${name} 宿应存在`).toBeDefined();
      expect(m!.element, `${name}：引擎应维持果老标准「${rec.engineStandard}」而非琴堂「${rec.qintang}」`).toBe(rec.engineStandard);
    }
  });

  it('琴堂与引擎一致宿抽查（歌诀转录正确性对拍）', () => {
    for (const rec of QINTANG_AGREE) {
      const m = findMansion(rec.name);
      expect(m, `${rec.name} 宿应存在`).toBeDefined();
      expect(m!.element).toBe(rec.engineStandard);
    }
  });

  it('分歧表完整性：15 个条件/异读宿全部登记', () => {
    expect(Object.keys(QINTANG_DIVERGENT).sort()).toEqual(
      ['危', '毕', '娄', '室', '心', '尾', '张', '昴', '斗', '氐', '牛', '虚', '角', '鬼', '觜'].sort(),
    );
  });
});
