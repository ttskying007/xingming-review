/**
 * B3139 论运篇·论财段收尾清点锁（纯勘察批，免 SW）
 * 断言=六财句全域归属：①B3138 lunyun_cai 4 判实装+2 登记 ②自生自旺=miaoxuan_geju 已装
 * ③库头财=zaqi_caiguan 已装（钱糓之任 quote 同段语证）④真财=jinbuhuan 已装。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

const rd = (p: string) => readFileSync(join(__dirname, p), 'utf-8');

describe('b3139 luncai closeout lock', () => {
  it('B3138 六财句四判实装+双登记锚', () => {
    const src = rd('../../src/engine/bazi/bazi_lunyun_cai.ts');
    for (const q of ['子母财', '类财煞', '财会煞', '长生财', '疑「己」讹', '食神中见库']) expect(src, q).toContain(q);
  });

  it('自生自旺句=miaoxuan_geju 纳音自生柱系同源已装', () => {
    const src = rd('../../src/engine/bazi/bazi_miaoxuan_geju.ts');
    expect(src).toContain('自生自旺');
  });

  it('库头财句=zaqi_caiguan 已装（钱糓之任同段）', () => {
    const src = rd('../../src/engine/bazi/bazi_zaqi_caiguan.ts');
    expect(src).toContain('钱糓之任');
  });

  it('真财句=jinbuhuan_gusui 已装+接线串全链', () => {
    expect(rd('../../src/engine/bazi/bazi_jinbuhuan_gusui.ts')).toContain('真财');
    const rep = rd('../../src/engine/bazi/bazi_comprehensive_report.ts');
    expect(rep).toContain('【三命通会·论运篇·');
    expect(rep).toContain('【三命通会·理愚歌·');
  });
});
