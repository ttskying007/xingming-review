/**
 * B3834 — 完整报告载荷审计（"19MB 是哪些键撑起来的"）
 *
 * B3828–B3831 把命中路径压到 23ms / 1.9MB，但**首屏仍要传+解析 ~19MB**。
 * 要再往下压，必须先知道钱花在哪些键上——本批只做审计与方案，**不改默认响应形状**。
 *
 * 实测（1990-05-12）：总 19.03MB（gzip 1.8MB），前 3 键占 **78.7%**：
 * `periodReading 8.40MB`、`lifecycleReport 5.18MB`、`ziweiDayunReports 1.38MB`。
 * 前两个的读者都是**独立面板**（ReportDataExplorerSection / LifecyclePanel），首屏并不需要。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SCRIPT = fs.readFileSync('scripts/audit_report_payload.mjs', 'utf8');
const DOC = fs.readFileSync('docs/完整报告载荷审计_20261027.md', 'utf8');

describe('B3834 载荷审计', () => {
  it('锁1：脚本按顶层键量字节 + 钻两层 + 输出 top3Share（可读的"集中度"指标）', () => {
    expect(SCRIPT).toContain('const top = Object.entries(report)');
    expect(SCRIPT).toContain('const DRILL = ');
    expect(SCRIPT).toContain('top3Share');
    // B3837b：omit 运行写独立证据（`_tmp_b3834_payload_omit.json`），默认那份不被覆盖
    expect(SCRIPT).toContain("const evName = OMIT ? '_tmp_b3834_payload_omit.json' : '_tmp_b3834_payload.json';");
    // B3896 迁移：证据目录改为可覆盖（`PAYLOAD_EVIDENCE_DIR`），能力不变、位置变了
    expect(SCRIPT).toContain('const EVIDENCE_DIR = process.env.PAYLOAD_EVIDENCE_DIR');
    expect(SCRIPT).toContain('fs.writeFileSync(`${EVIDENCE_DIR}/${evName}`');
    // ESM 里不许出现 require（本项目踩过）
    expect(SCRIPT).not.toContain('require(');
  });

  it('锁2：证据文件结构（total/topKeys/drill/top3Share）且集中度确实很高', () => {
    const p = 'docs/evidence/_tmp_b3834_payload.json';
    expect(fs.existsSync(p)).toBe(true);
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as {
      totalMb: number; wireMb: number; top3Share: number;
      topKeys: Array<{ key: string; mb: number }>;
      drill: Record<string, Array<{ key: string; bytes: number }>>;
    };
    expect(ev.totalMb).toBeGreaterThan(10);
    expect(ev.wireMb).toBeGreaterThan(0);
    expect(ev.wireMb).toBeLessThan(ev.totalMb / 5);   // gzip 至少 5×
    expect(ev.top3Share).toBeGreaterThan(60);          // 少数键撑起大部分体积
    expect(ev.topKeys.length).toBeGreaterThanOrEqual(8);
    expect(ev.topKeys[0].key).toBe('periodReading');
    expect(ev.topKeys[1].key).toBe('lifecycleReport');
    expect(Object.keys(ev.drill).length).toBeGreaterThanOrEqual(4);
  });

  it('锁3：文档写明消费方与三个方案（不许只给数字不给取舍）', () => {
    expect(DOC).toContain('消费方对照');
    expect(DOC).toContain('ReportDataExplorerSection');
    expect(DOC).toContain('LifecyclePanel');
    expect(DOC).toContain('**B 惰性加载两个独立面板字段**');   // 方案表里的 B 行
    expect(DOC).toContain('−71.4%');
    // 明确"不改默认行为"
    expect(DOC).toContain('不改默认行为');
  });
});
