/**
 * B2445：渊海子平语料尾部《会要命书说》@56417 审计锁批
 * 定案：全段 460 字为合编跋文（说明渊海+渊源二书合成一集缘起），
 * 无可计算命理判词——诚实登记不装（B2439/B2436 审计锁批先例形态）。
 * 至此渊海子平语料（len 56877）全部段落处理完毕。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2445 会要命书说跋文定案', () => {
  it('语料尾部确为跋文（证据句存在）', () => {
    const corpus = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    const tail = corpus.slice(56417);
    expect(tail).toContain('会　要　命　书　说');
    expect(tail).toContain('合成一集');
    expect(tail).toContain('删繁去简');
    // 跋文之后即站点 footer（语料终点证据；长度断言不可用：JS length 按 UTF-16 计与 python 字符数有差）
    expect(tail).toContain('daizhige.org');
  });
  it('跋文不可计算判词引擎未装（诚实不装）', () => {
    const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(report).not.toContain('会要命书说');
  });
  it('渊海语料全部锚点段落已处理（已装批次接线在案）', () => {
    const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    // 科甲歌 B2441 / 珞琭子消息赋 B2443 / 五行生剋赋 B2437 / 身弱论 B2435
    expect(report).toContain('assessKejiaGe');
    expect(report).toContain('assessXiaoxiFu');
    expect(report).toContain('assessWuxingShengke');
    expect(report).toContain('assessShenruoBu');
  });
});
