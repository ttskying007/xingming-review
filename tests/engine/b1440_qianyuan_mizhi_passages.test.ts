/**
 * B1440：《乾元秘旨》（清·舒继英）七政四余条文接通锁（B1420 管线模式）
 *
 * 43 条 QYMZ_001..043（总纲 + 42 节标题），殆知阁底本逐字切分。
 * 锁1 条数与逐字锚定；锁2 章节覆盖（经/络/贯/串/填/冲（己后补）/…/旨）；
 * 锁3 诚实登记：线性图版跳过 2、OCR 缺字「?」原样保留、PUA 缺字 \ue03d 原样保留、
 *     QYMZ_021「冲」节底本正文空缺（作者己后补为 QYMZ_022）不臆造。
 * 语证属性：citation corpus，keywords 未接入自动评分（诚实登记）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { qianyuanMizhiPassages, QIAN_YUAN_MIZHI_SKIPPED_DIAGRAM_LINES } from '../../src/engine/classics/qianyuan_mizhi_passages';

const CORPUS = readFileSync('docs/gj/txt/qianyuan_mizhi.txt', 'utf-8').replace(/\r\n/g, '\n');

describe('B1440 乾元秘旨条文接通', () => {
  it('锁1：43 条 QYMZ 逐字锚定 + 无头行/页脚污染', () => {
    expect(qianyuanMizhiPassages.length).toBe(43);
    expect(new Set(qianyuanMizhiPassages.map(p => p.id)).size).toBe(43);
    for (const p of qianyuanMizhiPassages) {
      expect(p.id).toMatch(/^QYMZ_\d{3}$/);
      expect(p.system).toBe('guolao');
      expect(p.source).toBe('乾元秘旨');
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.chapter?.length ?? 0).toBeGreaterThan(0);
      expect(p.keywords?.length ?? 0).toBeGreaterThanOrEqual(1);
      // 逐字锚定：整段 text 必须逐字存在于语料（含 ?/PUA 缺字原样保留）。
      // 特判：QYMZ_001 总纲正文跨 2 行已登记图版（元星天道立极之图/仰观天文之图 ASCII 图），
      // 图版行跳过造成语料非连续切分 → 降级为逐行锚定（每行仍须逐字在语料中）。
      if (p.id === 'QYMZ_001') {
        for (const line of p.text.split('\n')) {
          expect(CORPUS.includes(line), `${p.id} 逐行锚定失败: ${line.slice(0, 20)}…`).toBe(true);
        }
      } else {
        expect(CORPUS.includes(p.text), `${p.id} 逐字锚定失败`).toBe(true);
      }
      // 无书名头行 / 站点噪音污染
      expect(p.text).not.toContain('舒继英');
      expect(p.text).not.toContain('daizhige');
      expect(p.text).not.toContain('标题：');
    }
    // 首条锚：总纲以《楚词》九重天总起（残留头行已清除）
    expect(qianyuanMizhiPassages[0].id).toBe('QYMZ_001');
    expect(qianyuanMizhiPassages[0].chapter).toBe('总纲');
    expect(qianyuanMizhiPassages[0].text.startsWith('《楚词》言：阛则九重')).toBe(true);
    // 末条锚：旨
    expect(qianyuanMizhiPassages[42].id).toBe('QYMZ_043');
    expect(qianyuanMizhiPassages[42].chapter).toBe('旨');
  });

  it('锁2：章节覆盖——经/络/贯/串/填/冲（己后补）/守/钓/拱/夹/拦截/天官/限度/形气', () => {
    const byCh = new Map(qianyuanMizhiPassages.map(p => [p.chapter ?? '', p]));
    for (const ch of ['经', '络', '贯', '串', '填', '冲（己后补）', '守', '钓', '拱', '夹', '拦截', '天官', '限度', '形气']) {
      expect(byCh.has(ch), `缺章节：${ch}`).toBe(true);
    }
    // 经/络/贯/串 定义首句锚（七政四余关系法核心）
    expect(byCh.get('经')!.text).toContain('经者四经');
    expect(byCh.get('串')!.text).toContain('串者，在立命立度之度也');
    expect(byCh.get('填')!.text).toContain('填者四柱填实也');
    expect(byCh.get('冲（己后补）')!.text).toContain('冲者对宫冲照也');
    // 旨节末锚（行度逐年扣清）
    expect(byCh.get('旨')!.text).toContain('某宫行几年，惟七年、八年、十一年尤须逐年扣清');
  });

  it('锁3：诚实登记——图版跳过 2、OCR 缺字与 PUA 缺字原样保留、冲节空缺不臆造', () => {
    expect(QIAN_YUAN_MIZHI_SKIPPED_DIAGRAM_LINES).toBe(2);
    // OCR 缺字「?」不臆造补齐：可?矣 / 裨?知
    const all = qianyuanMizhiPassages.map(p => p.text).join('\n');
    expect(all).toContain('可?矣');
    expect(all).toContain('裨?知');
    // PUA 缺字（\ue03d，OCR 私有区缺字映射）原样保留
    expect(all).toContain('\ue03d');
    // QYMZ_021「冲」节底本正文空缺（仅存 PUA 标题两字），不臆造补齐；作者补文在 QYMZ_022
    const p21 = qianyuanMizhiPassages.find(p => p.id === 'QYMZ_021')!;
    expect(p21.text).toBe(p21.chapter);
    expect(p21.text).toBe('\ue03d\ue03d');
    const p22 = qianyuanMizhiPassages.find(p => p.id === 'QYMZ_022')!;
    expect(p22.chapter).toBe('冲（己后补）');
  });
});
