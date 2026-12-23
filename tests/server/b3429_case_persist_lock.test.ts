/**
 * B3429：命例库保存链路实机证据锁（编辑器 HTML 往返）
 *
 * 背景：B3428 只证明编辑器能产出 <strong>/<em>/<h2>，没证明「保存后拿回来还是同一份 HTML」。
 * 本锁钉住真实 API 往返：POST(201) → GET 命中且 notes 逐字一致 → PUT(200) 全量替换后一致
 * → DELETE(200) 后列表无残留（探针在 finally 里清理，不污染用户命例库）。
 *
 * 附带记录：PUT 是**全量替换**语义（sanitizeCaseInput 要求必填字段），部分字段更新会 400
 * ——前端整行回传故无影响，但外部调用方需注意。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');

describe('B3429 命例库保存链路', () => {
  it('锁1：探针覆盖 POST/GET/PUT/DELETE 且 finally 清理', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3429_case_persist.mjs'), 'utf-8');
    expect(s).toContain('/api/cases');
    expect(s).toContain("method: 'POST'");
    expect(s).toContain("method: 'PUT'");
    expect(s).toContain("method: 'DELETE'");
    expect(s).toContain('finally');
    expect(s).toContain('deletedClean');
  });

  it('锁2：证据显示 HTML 原样往返且已清理', () => {
    const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3429_case_persist.json'), 'utf-8'));
    expect(j.ok).toBe(true);
    expect(j.steps.post).toBe(201);
    expect(j.steps.found).toBe(true);
    expect(j.steps.notesRoundTrip).toBe(true);
    expect(j.steps.put).toBe(200);
    expect(j.steps.updateRoundTrip).toBe(true);
    expect(j.steps.delete).toBe(200);
    expect(j.steps.deletedClean).toBe(true);
    expect(j.notes).toContain('<strong>星命溯源</strong>');
  });
});
