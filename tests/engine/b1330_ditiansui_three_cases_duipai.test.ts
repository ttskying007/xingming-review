/**
 * B1330 锁：滴天髓三古例批量对拍（琼林造/风疾造/知县造）
 *
 * 来源：docs/gj/txt/ditiansui_chanwei_clean.txt（B1328 干净底本，B1330 定锚）。
 * 注：琼林造/风疾造为双候选纪年（1748/1808、1710/1770），年龄结构同构（B1328 裁定），
 * 本锁按主锚 1748/1710 断言；知县造双候选 1700-12-01 / 1760-11-16 同理按 1700 断言。
 *
 * 对拍结果（B1330 审计）：
 * ① 琼林造（戊辰 戊午 戊申 己未）1781 辛丑年「饮鹿鸣宴琼林」（进士，33 岁辛酉运）
 *    → bazi EXAM 在场（bazi_study_02 弱引动「流年逢文昌/学堂/贵人」）= TP。
 * ② 琼林造 1786 丙午年「壬戌运而亡」（38 岁）→ HEALTH 缺席 = 诚实 FN（死亡域判据不涉）。
 * ③ 风疾造（庚寅 辛巳 丙寅 辛卯）1756 丙子年「风疾不起」（46 岁丙戌运）
 *    → 七政 HEALTH_EVENT 在场 = TP（health 域首个古例 TP）。
 * ④ 风疾造 1748 乙酉运财发十余万 → WEALTH_GAIN 在场（bazi+qizheng）= TP。
 * ⑤ 知县造（庚辰 丁亥 庚辰 丁丑）1726 丙午年「捷榜下知县」
 *    → 七政科名星（庚年金星科名，B1324 判据）+ 大定 EXAM 在场 = TP。
 *    **科名星判据第 3 个本真值 TP 检验例**（继案例 A 2002、状元造 1756）。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

function eventsOf(iso: string, hourStr: string, fromYear: number, toYear: number) {
  const rep = compileFullReport(`${iso} ${hourStr}`, 114.3, 30.6, {
    useTrueSolarTime: false,
  } as never, 'Asia/Shanghai', '男');
  return collectReportEventWindows(rep as never, 40, { fromYear, toYear }).flatMap((e) => e.events);
}

// 模块级单次编译（历史命例全量 compile >30s，分测重复编译会撞默认 testTimeout）
const EV_QIONG = eventsOf('1748-06-20', '14:00', 1749, 1828);
const EV_FENG = eventsOf('1710-05-29', '05:30', 1711, 1790);
const EV_ZHIXIAN = eventsOf('1700-12-01', '01:30', 1701, 1780);

describe('B1330 滴天髓三古例批量对拍', () => {
  it('锁1：琼林造 1781（辛丑）进士真值年 bazi EXAM 在场（TP，study_02 弱引动）', () => {
    const ev = EV_QIONG;
    const exam = ev.filter((w) => w.year === 1781 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'));
    expect(exam.length).toBeGreaterThan(0);
    expect(exam[0].evidence.join('')).toContain('文昌');
  });

  it('锁2：琼林造 1786（丙午）亡年 HEALTH 缺席（诚实 FN，死亡域不涉）', () => {
    const ev = EV_QIONG;
    const health = ev.filter((w) => w.year === 1786 && w.eventType === 'HEALTH_EVENT');
    expect(health).toEqual([]);
  });

  it('锁3：风疾造 1756（丙子）风疾不起真值年七政 HEALTH 在场（TP，health 域古例首例）', () => {
    const ev = EV_FENG;
    const health = ev.filter((w) => w.year === 1756 && w.eventType === 'HEALTH_EVENT' && w.sourceSystems?.includes('qizheng'));
    expect(health.length).toBeGreaterThan(0);
  });

  it('锁4：风疾造 1748 乙酉运财发真值年 WEALTH 在场（bazi+qizheng，TP）', () => {
    const ev = EV_FENG;
    const wealth = ev.filter((w) => w.year === 1748 && w.eventType === 'WEALTH_GAIN');
    const sys = new Set(wealth.flatMap((w) => w.sourceSystems ?? []));
    expect(sys.has('bazi')).toBe(true);
    expect(sys.has('qizheng')).toBe(true);
  });

  it('锁5：知县造 1726（丙午）捷榜真值年七政科名 EXAM 在场（TP，科名泛化第 3 例）', () => {
    const ev = EV_ZHIXIAN;
    const exam = ev.filter((w) => w.year === 1726 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('qizheng'));
    expect(exam.length).toBeGreaterThan(0);
    expect(exam[0].evidence.join('')).toContain('定科名星');
  });
});