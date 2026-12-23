/**
 * B1575 永久锁：bazi_study_06 比劫帮身×冲合财星科甲通道实装（方向 A·科甲域 FN 池翻转第 2 批）。
 *
 * 缺口来源：B1326 登记「杀重用印造」（滴天髓阐微，ditiansui_chanwei.txt L1642-1661）纪年歧义暂缓；
 *   本批考证解锚：己亥/丙寅/戊子/甲寅 → 1779-02-18 寅时（1659/1719/1779/1839 四个己亥年逐日扫描
 *   丙寅月戊子日唯一命中 1779-02-18；阴男逆排大运 乙丑@1784/甲子@1794/癸亥/壬戌/辛酉@1824/庚申
 *   与原书逐字一致）。
 * 典据（红线 4）：任注语证「兼之运走西北，戊午年中乡榜，己丑中进士，此两年比劫帮身，冲去财星之妙也」
 *   ——n=2 双例同一注文（比照 B1408 n=1 双源实装先例）。
 * 判据窄口径（全条件与）：①流年干比肩/劫财；②日主偏弱（B188 wuxingStrength<50 中点半区定性档，
 *   引擎降级无值 fail-closed）；③流年支冲/六合命局本气财星支（午冲子/丑合子水财）。
 * tier='manifestation'（对齐 study_02/04/05 弱引动：通道信号非登科判别器，B1357 presence-only 维持）。
 * 负对照：1836 丙申（流年干丙=偏印非比劫）等非比劫年不得触发；study_01/02 文昌学堂通道证据不得混入
 *   （戊日主文昌=申/学堂=寅，1798 午/1829 丑均非其位）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/bazi/event_rules_study_migration.ts'), 'utf-8');
const DIAN = readFileSync(resolve(__dirname, '../../docs/gj/txt/ditiansui_chanwei.txt'), 'utf-8');

const c = calculateBazi('1779-02-18 04:00', 116.4, 39.9, 'Asia/Shanghai', '男', false);
const gz = (p: { ganzhi?: string } & Record<string, unknown>) => (p as { ganzhi?: string }).ganzhi ?? '';
const chartGz = [gz(c.year), gz(c.month), gz(c.day), gz(c.hour)] as string[];
const lucks = ((c as unknown as { majorLucks?: Array<{ ganzhi?: string; startYear?: number }> }).majorLucks ?? []) as Array<{ ganzhi?: string; startYear?: number }>;

function eventsOf(year: number, dayun: string): Array<Record<string, unknown>> {
  const rep = analyzeBaziMonthlyEvents({ chart: c, birthYear: 1779, year, dayunGanZhi: dayun, sex: '男' } as never) as unknown as { yearlyWindows?: Array<Record<string, unknown>> };
  return (rep?.yearlyWindows ?? []) as Array<Record<string, unknown>>;
}
function examEvents(year: number, dayun: string): string {
  return eventsOf(year, dayun)
    .map((e) => `${e.type ?? e.eventType ?? ''}:${(e.evidence ?? e.evidences ?? []) as unknown as string}`)
    .filter((s) => s.includes('EXAM'))
    .join(' | ');
}

describe('B1575 bazi_study_06 比劫帮身冲合财星科甲通道', () => {
  it('锁1 源码：判据窄口径（比劫门 + 偏弱 fail-closed 门 + 冲合财星）与 manifestation tier 在场', () => {
    expect(SRC).toContain("id: 'bazi_study_06'");
    expect(SRC).toContain("ys !== '比肩' && ys !== '劫财'");
    expect(SRC).toContain("dmLevel !== '囚' && dmLevel !== '死'");
    expect(SRC).toContain('biJieChongHeCaiXing(ctx).length > 0');
    expect(SRC).toContain('evaluateSishiWangxiang');
    expect(SRC).toMatch(/bazi_study_06[\s\S]{0,600}tier: 'manifestation'/);
    expect(SRC).toContain('此两年比劫帮身，冲去财星之妙也');
  });

  it('锁2 典据锚：任注原文在场（戊午中乡榜/己丑中进士/比劫帮身冲去财星）', () => {
    expect(DIAN).toContain('戊午年中乡榜，己丑中进士');
    expect(DIAN).toContain('此两年比劫帮身，冲去财星之妙也');
  });

  it('锁3 考证锚：1779-02-18 四柱 己亥/丙寅/戊子/甲寅 + 阴男逆排大运链与原书逐字一致', () => {
    expect(chartGz).toEqual(['己亥', '丙寅', '戊子', '甲寅']);
    expect(c.luckDirection).toBe('逆');
    const chain = lucks.map((l) => `${l.ganzhi ?? ''}@${l.startYear ?? ''}`).slice(0, 6).join(' ');
    expect(chain).toContain('乙丑@1784');
    expect(chain).toContain('甲子@1794');
    expect(chain).toContain('辛酉@1824');
  });

  it('锁4 行为：1798 戊午（甲子运）中乡榜 = study_06 FN 翻转为 TP（比劫+冲财星）', () => {
    const ev = examEvents(1798, '甲子');
    expect(ev).toContain('EXAM');
    expect(ev).toMatch(/比肩.*透出帮身|劫财.*透出帮身/);
    expect(ev).toMatch(/流年支【午】冲命局财星支【子】/);
  });

  it('锁5 行为：1829 己丑（辛酉运）中进士 = study_06 FN 翻转为 TP（比劫+合财星）', () => {
    const ev = examEvents(1829, '辛酉');
    expect(ev).toContain('EXAM');
    expect(ev).toMatch(/流年支【丑】合命局财星支【子】/);
  });

  it('锁6 负对照与并存登记：study_06 证据在场；非比劫年不触发；并存通道合法', () => {
    const ev = examEvents(1798, '甲子') + examEvents(1829, '辛酉');
    // study_06 自身证据两条年度均在场（锁4/5 已验），此处登记并存通道（多规则同帧一致增强，融合层正常）：
    // 1798 戊午另触发 study_05（午+寅寅 三合火印局）；1829 己丑另触发 study_02（丑=戊日主天乙贵人）。
    expect(ev).toMatch(/三合印局|天乙贵人/);
    // 1836 丙申：流年干丙=偏印，非比劫 → study_06 门不开（无「透出帮身」证据）
    const neg = examEvents(1836, '庚申');
    expect(neg).not.toMatch(/透出帮身/);
  });
});
