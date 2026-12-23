/**
 * B3843 — 阳宅流派 `details` 字段消费审计（三态：direct / generic / none）
 *
 * 起因：B3813 只审了阴宅 `details`（56 字段）。阳宅是另一条 P0 域，且结构更碎——
 * **19 个流派插件**各自往 `details` 塞字段，共 **74 个**。
 *
 * **第一版判据是假红**：只认"按名字读" ⇒ 60 个字段被判 `no-reader`。
 * 实际阳宅面板有两处**通用展开**（`SchoolsDetailSection.formatDetailRows` → `Object.entries(details)`、
 * `YangResultCards`「详细数据」同款），字段会被列出来 —— 只是没有专门排版。
 * ⇒ 三态：`direct`（14）｜`generic`（60）｜`none`（**0**）。验收标准落在 `noReader === 0`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SRC = fs.readFileSync('scripts/audit_yang_details_consumption.mjs', 'utf8');
/** B5576：测试跑闸门时证据进临时目录，不改写仓库内已跟踪的证据文件。 */
const EVIDENCE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'b3843-evidence-'));
const ENV = { ...process.env, XMSY_EVIDENCE_DIR: EVIDENCE_DIR };

describe('B3843 阳宅 details 消费审计', () => {
  it('锁1：三态判据与"不认同名属性"的口径都在代码里', () => {
    expect(SRC).toContain("status: hits.length > 0 ? 'direct' : hasGenericExpansion ? 'generic' : 'none',");
    expect(SRC).toContain("genericReaderFiles: genericReaderFiles.map((r) => r.file),");
    // 通用展开的两种真实写法都要认（Object.entries / formatDetailRows）
    expect(SRC).toContain('Object\\.(entries|keys|values)\\(\\s*[^)]{0,120}details');
    expect(SRC).toContain('formatDetailRows\\(\\s*[^)]{0,120}details');
  });

  it('锁2（验收标准）：真无读者 = 0 —— 每个字段至少能被通用表格列出', () => {
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/audit_yang_details_consumption.mjs', '--json'], { encoding: 'utf8', env: ENV });
    } catch (e) {
      throw new Error(`审计脚本自身失败：${String(e)}`);
    }
    const data = JSON.parse(out);
    expect(data.fields).toBeGreaterThan(50); // 字段抽取没退化成空
    expect(data.schoolFiles).toBeGreaterThan(10);
    expect(data.noReader).toBe(0);
    expect(data.genericReaderFiles.length).toBeGreaterThan(0);
    // 两类都要有量，否则说明某一侧判据失效（全 direct 或全 generic 都不正常）
    expect(data.direct).toBeGreaterThan(5);
    expect(data.genericOnly).toBeGreaterThan(30);
  });

  it('锁3：`--check` 在"真无读者 > 0"时必须 exit 1（演练过：假装没有通用展开 → exit 1 并列出 60 个键）', () => {
    // 真跑（当前状态应 exit 0）
    execFileSync(process.execPath, ['scripts/audit_yang_details_consumption.mjs', '--check'], { stdio: 'ignore', env: ENV });
    expect(SRC).toContain('if (asCheck && noReader.length > 0) {');
    expect(SRC).toContain('process.exit(1);');
  });

  it('锁4：证据与文档都在（可复核，不靠会话记忆）', () => {
    const ev = JSON.parse(fs.readFileSync(path.join(EVIDENCE_DIR, '_tmp_b3843_yang_details.json'), 'utf8'));
    expect(ev.noReader).toBe(0);
    expect(ev.rows.length).toBe(ev.fields);
    const md = fs.readFileSync('docs/阳宅details字段消费审计_20261028.md', 'utf8');
    expect(md).toContain('真无读者 0');
    expect(md).toContain('## 仅通用展开');
    expect(md).not.toContain('[object Object]'); // B3843 现场踩过：md 里插了对象
  });
});
