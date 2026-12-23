/**
 * B3833 — 客户端 304 的**可达性**：真实浏览器实测"当前不可达"（能力就绪、入口缺失）
 *
 * B3832 给 `remoteCalculate` 加了条件请求（304 复用上次对象）。但客户端缓存要生效，
 * 前提是**同一页面会话还能对同一份 params 再发一次请求**。
 * 实测（`scripts/probe_b3832_client_304.mjs`）：分析完成后 `#calculate_btn` 被报告视图替换、
 * 也没有"重新排盘"类按钮 ⇒ **同一会话无法再算一次 ⇒ 客户端 304 当前不可达**（探针 exit 3 "不适用"）。
 *
 * 根因在 `App.tsx`：`{!report && (…输入面板…)}` —— 有报告就不再渲染输入面板，也没有"清空报告"入口。
 *
 * 本锁固定三件事：①探针存在且能自己得出"可达/不可达"结论；②当前证据是"不可达"；
 * ③一旦 UI 长出重算入口，**证据必须刷新**（锁会红，提醒把结论改成"可达"并补命中验证）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = fs.readFileSync('scripts/probe_b3832_client_304.mjs', 'utf8');

describe('B3833 客户端 304 可达性', () => {
  it('锁1：探针以"有没有再算入口"判定可达性，并给出 exit 3（不适用）', () => {
    expect(PROBE).toContain('reRunCandidates');
    expect(PROBE).toContain("process.exit(out.applicable ? 0 : 3);");
    expect(PROBE).toContain('#calculate_btn');
  });

  it('锁2：根因写清楚（有报告就不渲染输入面板）', () => {
    const app = fs.readFileSync('src/App.tsx', 'utf8');
    expect(app).toContain('{!report && (');
    // 没有"清空报告/重新排盘"的入口
    expect(app).not.toContain('onClearReport');
  });

  it('锁3：当前证据 = 不可达（UI 一旦加重算入口，这条会红，必须刷新结论）', () => {
    const p = 'docs/evidence/_tmp_b3832_client_304.json';
    expect(fs.existsSync(p)).toBe(true);
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as {
      applicable: boolean;
      repeatEntry: { calculateBtnAfterAnalysis: boolean; reRunCandidates: string[] };
      firstRequest: { status: number; etag: string | null };
      verdict: string;
    };
    expect(ev.applicable).toBe(false);
    expect(ev.repeatEntry.calculateBtnAfterAnalysis).toBe(false);
    expect(ev.repeatEntry.reRunCandidates).toEqual([]);
    expect(ev.verdict).toContain('当前不可达');
    // 首次请求仍是 200 且带 ETag（说明服务端条件请求的前提已就绪）
    expect(ev.firstRequest.status).toBe(200);
    expect(String(ev.firstRequest.etag)).toContain('W/');
  });
});
