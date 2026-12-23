/**
 * B3912 — 紫微：长生十二神起始宫与流昌曲魁钺，查不到不许"从编出来的宫位起排"
 *
 * ①`CHANGSHENG_START_BY_JU[wuxingJu] ?? 8` ⇒ 局数未知时**12 颗长生星**从"申宫"起排，全盘错位。
 * ②`LIUCHANG ?? 5` / `LIUQU ?? 9` / `kui ?? 1` / `yue ?? 7` ⇒ 四颗流曜被摆到编出来的宫位；
 *   下游还拿 `liuChang === tianmaIdx` 做「流昌叠马」加验，`null` 与数字比较会静默 false（意图要显式）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calcLiuChangQu, liuChangQuSkips } from '../../src/engine/ziwei/ziwei_liuchangqu.ts';
import { ziweiPlacementSkips } from '../../src/engine/ziwei/ziwei_engine.ts';

const ENG = fs.readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf8');
const LCQ = fs.readFileSync('src/engine/ziwei/ziwei_liuchangqu.ts', 'utf8');
const DAYUN = fs.readFileSync('src/engine/ziwei/ziwei_dayun_enhanced.ts', 'utf8');

describe('B3912 紫微安星表兜底', () => {
  it('锁1：十干流昌曲魁钺全部可解析（null 一个都不该有）', () => {
    liuChangQuSkips.length = 0;
    for (const g of ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']) {
      const r = calcLiuChangQu(g);
      for (const k of ['liuChang', 'liuQu', 'liuKui', 'liuYue'] as const) {
        expect(typeof r[k], `${g}.${k}`).toBe('number');
      }
    }
    expect(liuChangQuSkips).toEqual([]);
  });

  it('锁2：未知年干 ⇒ 四项全 null 且登记（不再兜 5/9/1/7）', () => {
    liuChangQuSkips.length = 0;
    const r = calcLiuChangQu('X');
    expect(r).toEqual({ liuChang: null, liuQu: null, liuKui: null, liuYue: null });
    expect(liuChangQuSkips).toEqual(['流昌', '流曲', '流魁', '流钺']);
  });

  it('锁3：源码里三处兜底消失，长生十二神缺失时整组跳过', () => {
    expect(LCQ.includes('LIUCHANG[yearGan] ?? 5')).toBe(false);
    expect(LCQ.includes('LIUQU[yearGan] ?? 9')).toBe(false);
    expect(ENG.includes('CHANGSHENG_START_BY_JU[wuxingJu] ?? 8')).toBe(false);
    expect(ENG).toContain('ziweiPlacementSkips.push("长生十二神")');
    expect(ziweiPlacementSkips).toBeDefined();
    // 流昌叠马加验要显式判 null
    expect(DAYUN).toContain('liuChangIdx !== null && liuChangIdx === tianmaIdx');
  });
});
