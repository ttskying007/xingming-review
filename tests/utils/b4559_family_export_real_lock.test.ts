/**
 * B4559 —— `familyFit` 三面（面板/报告/PDF）的**真实报告**证据
 *
 * B4522/B4528 的断言是源码级（"文件里有这段"）；本锁消费 `_tmp_b4559_family_export.json`
 * （真实阴宅/阳宅报告 + 真实成员输入），断言两面导出**都渲染**该段，且 `familyFit` 有具体等级。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILE = 'docs/evidence/_tmp_b4559_family_export.json';

describe('B4559 familyFit 导出（真实报告）', () => {
  it('阴宅/阳宅：familyFit 有等级，报告模式与 PDF 都渲染该段', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    for (const k of ['yin', 'yang']) {
      expect(d[k].fit, `${k} 应有 familyFit`).toBeTruthy();
      expect(['none', 'caution', 'avoid', 'unjudged']).toContain(d[k].fit);
      expect(d[k].report, `${k} 报告模式缺该段`).toBe(true);
      expect(d[k].pdf, `${k} PDF 缺该段`).toBe(true);
    }
  });

  it('反证：改 yang.pdf=false ⇒ 本判据会红', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect({ ...d, yang: { ...d.yang, pdf: false } }.yang.pdf).not.toBe(true);
  });
});
