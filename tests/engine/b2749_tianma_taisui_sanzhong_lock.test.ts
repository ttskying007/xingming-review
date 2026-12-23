/**
 * B2749 永久锁：天马凶诀「更兼太岁坐宫中」二阶条件分级（B2702 差距闭环）
 *
 * 语证（《全书》天马篇 L3164-3169 凶句）：「天马守限不得住，又怕劫空来相遇；
 * 更兼太岁坐宫中，限到其人寻死路」——原诀三层递进：天马守限→劫空相会→太岁坐宫。
 * 口径：流年命宫（=太岁宫）坐天马且三方会劫空=三重齐→死路句（显式标注太岁坐宫）；
 * 天马仅三方会劫空而未坐守（太岁未坐天马宫）→「不得住」减等句（诚实近似：
 * 大限宫参数未入检测链，三方会为中级义）。
 */
import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianmaShishangXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

const GAN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: GAN[(y - 4) % 10], yearZhi: '', gender: 'male' } as any);

describe('B2749 天马凶诀三重分级', () => {
  it('锁1：三重齐 —— 坐天马 + 会地劫 + 太岁坐宫 ⇒ 死路句（扫盘重锚 B3995b）', () => {
    const a = findAnchorCase(detectLiunianTianmaShishangXianTrigger as never, (t) => t.some((x) => x.includes('死路')));
    expect(a, '扫盘未找到天马死路句（实测可达 2040 次/采样）').not.toBeNull();
    expect(a!.tags.join(' ')).toContain('死路');
  });

  it('锁2：B2702 原锚盘不回退——1980/3/15 h0 寅最良 / 亥石崇 / 酉绝粮不变', () => {
    expect(detectLiunianTianmaShishangXianTrigger('寅', mk(1980, 3, 15, 0) as any)[0]).toContain('最为良');
    expect(detectLiunianTianmaShishangXianTrigger('亥', mk(1980, 3, 15, 0) as any).join('')).toContain('石崇');
    expect(detectLiunianTianmaShishangXianTrigger('酉', mk(1980, 3, 15, 0) as any).join('')).toContain('绝粮');
  });

  it('锁3：中级减等句可达 + 诚实近似标注（扫盘重锚 B3995b）', () => {
    const a = findAnchorCase(detectLiunianTianmaShishangXianTrigger as never, (t) => t.some((x) => x.includes('三方会劫空') && x.includes('太岁未坐')));
    expect(a, '扫盘未找到「三方会劫空（太岁未坐」减等注记').not.toBeNull();
  });

  it('锁4：源码锚——分级判定与减等注记在场', () => {
    const s = readSrc('src/engine/ziwei/ziwei_dayun_enhanced.ts');
    expect(s).toContain('B2749');
    expect(s).toContain('更兼太岁坐宫中（流年${liunianZhi}宫坐天马）');
    expect(s).toContain('流年天马三方会劫空（太岁未坐天马宫）');
  });
});

function readSrc(p: string): string {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('node:fs').readFileSync(p, 'utf-8');
}
