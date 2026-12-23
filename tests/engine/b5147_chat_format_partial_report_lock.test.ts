/**
 * B5147 —— **一个"有 key、没内容"的盘面字段，能让整条 AI 对话 500**
 *
 * 实测（本机 `POST /api/chat`，`context.analysisResult.ziweiChart = {}`）：
 * ```
 * http 500 {"error":"服务内部错误（已记录）…","kind":"internal"}
 * server_errors: TypeError: Cannot read properties of undefined (reading 'undefined')
 *                at formatAnalysisForChat (server.cjs:133541)
 * ```
 * 根因：`const it = z.palaces[z.mingGong]` —— 当 `palaces` 与 `mingGong` 都不存在时，
 * 等价于 `undefined[undefined]`，报错信息正是 "reading 'undefined'"。
 * 同类脆弱点还有 `p.mainStars.join('、')`、`p.sihua.length`（宫位对象缺字段时炸 "join/length"）。
 *
 * 为什么真实用户会碰到：降级盘（子系统失败）/ 裁剪盘（`?omit=`）/ 历史快照 / 老版本存的命例，
 * 都可能给出「有 key、没内容」的报告；而 `chatHasReport()`（B5143）也把这类算作"带盘"。
 * 聊天**不该**因为盘面字段缺失而 500 —— B3708b 已经为 `birthInfo` 缺失修过同一条。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { formatAnalysisForChat, buildSystemPrompt } from '../../src/engine/ai_chat_engine.ts';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';   // 反向断言必须剥注释（本批注释里就引用了旧写法）

const SRC = fs.readFileSync('src/engine/ai_chat_engine.ts', 'utf8');
const SRC_CODE = String(stripComments(SRC));

describe('B5147 残缺盘面不得让对话崩', () => {
  it('① 回归本批现场：`ziweiChart = {}` 必须正常返回（原来抛 TypeError）', () => {
    expect(() => formatAnalysisForChat({ ziweiChart: {} })).not.toThrow();
    expect(formatAnalysisForChat({ ziweiChart: {} })).toBeTypeOf('string');
  });

  it('② 宫位缺字段（无 mainStars/sihua/dizhi）也不炸', () => {
    const partial = { ziweiChart: { mingGong: 0, palaces: [{ name: '命宫' }, {}] } };
    expect(() => formatAnalysisForChat(partial)).not.toThrow();
    expect(formatAnalysisForChat(partial)).toContain('命宫');
  });

  it('③ 反证·正常盘仍完整输出（兜底没有把功能关掉）', () => {
    const ok = {
      ziweiChart: {
        mingGong: 0,
        palaces: [{ name: '命宫', dizhi: '子', mainStars: ['紫微'], sihua: ['化权'] }],
        sihua: { lu: '廉贞', quan: '破军', ke: '武曲', ji: '太阳' },
        daxian: [],
      },
    };
    const out = formatAnalysisForChat(ok);
    expect(out).toContain('【紫微命盘】命宫主星：紫微');
    expect(out).toContain('化禄：廉贞');
  });

  it('④ 反证·四化缺失时不再打印一行 "undefined"（宁可少一行）', () => {
    const out = formatAnalysisForChat({ ziweiChart: { palaces: [] } });
    expect(out).not.toContain('【四化】');
  });

  it('⑤ `buildSystemPrompt` 面对残缺盘也不炸（原来会走到同一处）', () => {
    expect(() => buildSystemPrompt({ birthInfo: { birthDate: '1990-05-12', gender: 'male' }, analysisResult: { ziweiChart: {} } } as never)).not.toThrow();
  });

  it('⑥ 源码口径：这三个访问必须带兜底（`z.palaces` 必须走 Array.isArray）', () => {
    expect(SRC).toContain('Array.isArray(z.palaces)');
    expect(SRC).toContain('(p?.mainStars ?? [])');
    expect(SRC).toContain('(p?.sihua ?? [])');
    // 反证：不许再出现裸 `z.palaces[z.mingGong]`
    expect(SRC_CODE).not.toMatch(/z\.palaces\[z\.mingGong\]/);
  });
});
