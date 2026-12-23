/**
 * B1413 永久锁：七政科甲星第二通道（《星学大成·定科甲星》）——琼林造 1781 七政侧 FN→TP。
 *
 * 缺口来源：琼林造（1748-06-20 14:00，戊辰生→科名星=土星）真值年 1781 中举，
 * bazi 侧 B1355 已 TP，但 qizheng 侧科名星判据（B1324 唯一通道）在 1781 不触发
 * （土星当年非庙旺顺行）——七政侧年级 FN。
 *
 * 语证（xingxue_dacheng.txt 定科甲星节，紧跟定科名星之后）：
 *   「科甲文星对命宫　逆留弱恶必难逢　庙旺七强行顺段　状元高第必登龙」
 *   原注：「假令人马宫为命与阴阳宫相对即以水星为科甲星在七强顺段入庙必主高甲」；
 *   《张果星宗》卷二：「科甲之星对命宫，对宫官主要强隆」互证。
 * 实装：getKejiaStar（命宫对宫宫主）+ 月采样同型判读（复用 kemingMonthVerdict），
 * 双星独立判读、任一触发产合并单窗（防同月双计）。
 *
 * FP 面诚实登记：琼林造 1755-1800 qizheng EXAM 年次 11→40（科甲星通道扩 ~29 年次），
 * 印证 B1333 裁定「年面通道/背景信号，非年级判别器」——两通道并存后该裁定不变，
 * 域级 presence-only 用途维持；本锁固化 FP 面基线防未来漂移无感膨胀。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

const rep = await compileFullReport('1748-06-20 14:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const evs = collectReportEventWindows(rep, 60, { fromYear: 1755, toYear: 1800 }).flatMap((e) => e.events);
const qzExam = evs.filter((w) => w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('qizheng'));
const y1781 = qzExam.filter((w) => w.year === 1781);
const qzExamYears = new Set(qzExam.map((w) => w.year));

describe('B1413 七政科甲星第二通道（琼林造 1781 FN→TP）', () => {
  it('锁1：四柱锚——戊辰年（1748）不漂移，与 B1355 同锚', () => {
    const b = (rep as { baziChart?: { year: { ganzhi: string } } }).baziChart;
    expect(b?.year.ganzhi).toBe('戊辰');
  });

  it('锁2：1781 真值年 qizheng EXAM 在场（七政侧年级 FN→TP）', () => {
    expect(y1781.length).toBeGreaterThan(0);
  });

  it('锁3：归因——1781 证据链含「定科甲星」（科甲星通道，非科名星通道）', () => {
    const joined = y1781.map((w) => (w.evidence ?? []).join('')).join('');
    expect(joined).toContain('定科甲星');
  });

  it('锁4：FP 面基线——1755-1800 qizheng EXAM 年次 = 40（双通道并入后的固化基线）', () => {
    expect(qzExamYears.size).toBe(40);
  });
});
