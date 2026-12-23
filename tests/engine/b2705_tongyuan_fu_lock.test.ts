import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  TONGYUAN_FU,
  TONGYUAN_FU_FULLTEXT,
  getTongyuanFu,
  getAllTongyuanFu,
  listTongyuanFuNames,
} from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

/**
 * B2705 — 《张果星宗》通元赋·郑希诚注章全量落表锁（台账 570）
 * 语料：zhangguo_xingzong.txt L1037-1068（59 段郑注论断段）。
 * 红线：raw 全文直录不臆造（锁1 复原校验程序化比对源文件）；
 * 解释型数据本体不计分（锁4 无 score 字段）。
 */
const SRC = readFileSync(join(__dirname, '../../docs/gj/txt/zhangguo_xingzong.txt'), 'utf-8');
const SRC_LINES = SRC.split(/\r?\n/);

describe('B2705 通元赋郑注章落表', () => {
  it('锁1：复原校验——59 段连排 = 源 L1037-1068 全文（零缺漏零重叠）', () => {
    const fullcat = SRC_LINES.slice(1036, 1068).join('');
    expect(TONGYUAN_FU.length).toBe(59);
    expect(TONGYUAN_FU_FULLTEXT).toBe(fullcat);
  });

  it('锁2：首段「四元」直录原文', () => {
    const s = getTongyuanFu('四元');
    expect(s?.raw).toContain('四元者，乃仁元、寿元、禄元、马元');
    expect(s?.raw).toContain('马元为贵禄');
    expect(s?.raw).toContain('寿元惟向纳音取要');
  });

  it('锁3：十二字要诀两段直录（明晦升沉顺逆衰旺掩蚀冲制/朝拱夹辅分会引从截漏守岐）', () => {
    const a = getTongyuanFu('明晦升沉顺逆衰旺掩蚀冲制');
    expect(a?.raw).toContain('此论十二字字字要紧关');
    expect(a?.raw).toContain('日在六阳位为明，过未则晦');
    const b = getTongyuanFu('朝拱夹辅分会引从截漏守岐');
    expect(b?.raw).toContain('此论十二字字字要详察');
    expect(b?.raw).toContain('在前曰引，在后曰从');
  });

  it('锁4：解释型数据本体不计分——全部段无 score 字段', () => {
    for (const seg of TONGYUAN_FU) {
      expect(Object.keys(seg).sort()).toEqual(['name', 'raw']);
    }
  });

  it('锁5：getAll 重出行为+listTongyuanFuNames 章序', () => {
    expect(listTongyuanFuNames().length).toBe(59);
    expect(listTongyuanFuNames()[0]).toBe('四元');
    expect(getAllTongyuanFu('四元').length).toBe(1);
    // B265 律：raw 保留注语原貌
    expect(getTongyuanFu('火逼金龙水渰玉犬')?.raw).toContain('此承上文而言');
  });

  it('锁6：尾段天元玉册总束+八卦失格关键句', () => {
    expect(getTongyuanFu('天元玉册总束')?.raw).toContain('贵贱定矣');
    expect(getTongyuanFu('乾坤否塞')?.raw).toContain('亥宫金罗交制，申宫土计混淆');
    expect(getTongyuanFu('山泽通气水火既济')?.raw).toContain('火旺南离午位，水清宝瓶子宫');
  });
});
