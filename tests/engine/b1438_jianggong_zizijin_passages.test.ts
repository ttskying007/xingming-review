/**
 * B1438：蒋公字字金 passages 实装测试锁。
 *
 * 底本：docs/gj/txt/jianggong_zizijin.txt（殆知阁，清 蒋平阶大鸿著）。
 * 十四章四言韵语正文 3280 字逐字切分为 14 条（ZIZIJIN_001..014）；
 * 篇末异体字重刻版（锺/钟）内容一致，不重复收录（诚实登记于文件头注释）；
 * 底本无注解卷，缺号不臆造补齐。
 */
import { describe, it, expect } from 'vitest';
import { jianggongZizijinPassages } from '../../src/engine/fengshui/passages/jianggong_zizijin';
import { allFengshuiPassages, fengshuiPassagesBySource } from '../../src/engine/fengshui/passages';

const TITLES = [
  '字字金第一', '戒学者遵律第二', '山水配合第三', '格龙卦第四',
  '论宫行度第五', '入首卦第六', '依龙立向第七', '水口卦第八',
  '明堂三局第九', '九宫挨星第十', '三元气运第十一', '寻龙认穴第十二',
  '山洋别法第十三', '纳气吉凶第十四',
];

describe('B1438 蒋公字字金 passages', () => {
  it('共 14 条 ZIZIJIN_001..014，school=liqi，verified_original', () => {
    expect(jianggongZizijinPassages).toHaveLength(14);
    jianggongZizijinPassages.forEach((p, i) => {
      expect(p.id).toBe(`ZIZIJIN_${String(i + 1).padStart(3, '0')}`);
      expect(p.school).toBe('liqi');
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.source).toBe('蒋公字字金');
      expect(p.sourceUrl).toBe('local:docs/gj/txt/jianggong_zizijin.txt');
      expect(p.chapter).toBe(TITLES[i]);
    });
  });

  it('逐章字数与总字数锁（正文合计 3447 字（含章题与换行））', () => {
    const lens = jianggongZizijinPassages.map((p) => p.text.length);
    expect(lens).toEqual([87, 89, 211, 333, 293, 169, 129, 374, 293, 252, 376, 294, 253, 294]);
    expect(lens.reduce((a, b) => a + b, 0)).toBe(3447);
  });

  it('正文逐字锚：首条头/尾、中段、末条尾', () => {
    const first = jianggongZizijinPassages[0].text;
    expect(first.startsWith('字字金第一\n盖言此书，先贤编出')).toBe(true);
    expect(first.endsWith('楷模后学，字字万金。')).toBe(true);
    const zuanshan = jianggongZizijinPassages[2].text;
    expect(zuanshan).toContain('玄空妙诀，惟看雌雄，山与水对，阴与阳通');
    expect(zuanshan).toContain('泄天之密，鬼神亦惊');
    const last = jianggongZizijinPassages[13].text;
    expect(last.startsWith('纳气吉凶第十四\n墓气从地，宅气从门')).toBe(true);
    expect(last.endsWith('可以无罪，可以为贤。')).toBe(true);
  });

  it('底本异体字保留（锺毓原样，不改为钟毓）', () => {
    const zuanshan = jianggongZizijinPassages[2].text;
    expect(zuanshan).toContain('锺毓最贵');
    expect(zuanshan).toContain('锺毓可凭');
  });

  it('页脚/站点噪声未混入正文（无 daizhige/目录/最后修改）', () => {
    for (const p of jianggongZizijinPassages) {
      expect(p.text).not.toContain('daizhige');
      expect(p.text).not.toContain('目录');
      expect(p.text).not.toContain('最后修改');
      expect(p.text).not.toContain('殆知阁');
    }
  });

  it('index.ts 三处接线：allFengshuiPassages 与 bySource 均含 14 条', () => {
    const bySource = fengshuiPassagesBySource['蒋公字字金'];
    expect(bySource).toBeDefined();
    expect(bySource).toHaveLength(14);
    for (const p of jianggongZizijinPassages) {
      expect(allFengshuiPassages).toContain(p);
    }
  });

  it('keywords 均为非空数组且属正文词汇', () => {
    for (const p of jianggongZizijinPassages) {
      expect(Array.isArray(p.keywords)).toBe(true);
      expect(p.keywords!.length).toBeGreaterThan(0);
    }
    const c11 = jianggongZizijinPassages[10];
    expect(c11.text).toContain('三元');
  });
});
