/**
 * B3636 锁：依赖安全收口 + "不可达的高危"要留下可达性论证
 *
 * 起点（2026-10-24）：`npm audit` **15 项**（high 8 / moderate 7 / critical 0）；
 * 收口后 **10 项**（high 4 / moderate 6 / 0 critical）。
 *
 * 本批做的四件≥high 的事：
 *   ① overrides 抬到修好版：`fast-uri ^3.1.9`（ajv8；4.x 跳大版本所以留在 3.x 最新）/ `js-yaml ^4.3.2` /
 *      `brace-expansion ^5.0.12` / `browserslist ^4.29.4`；
 *   ② `shadcn`（CLI/脚手架，**src 与 server 都没有 import**）从 dependencies 移到 devDependencies
 *      → 生产安装不再带它，其 zod 3.x 传递链也不再进运行时依赖图；
 *   ③ `@google/genai` 2.9.0 → ^2.31.0（只用 models.generateContent/Stream + response.text，API 未变）；
 *   ④ 剩下 4 项 high 全部来自 `@google/genai → @modelcontextprotocol/sdk@1.30.0`（genai 固定该版本）
 *      的 `body-parser 2.x` / `zod 3.x`：**我们从不调用 MCP 客户端路径**，不可从请求面触达；
 *      升级被上游 pin 住，登记为已知风险——本锁用"可达性断言"把它钉住（谁要是引入 MCP 调用，这条会红）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const readJson = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const PKG = readJson('package.json');

describe('B3636 依赖安全与可达性', () => {
  it('锁1：四个可安全修的传递依赖都钉在修好版（overrides 存在且不低）', () => {
    const ov = PKG.overrides ?? {};
    expect(ov['fast-uri']).toBeDefined();
    expect(ov['js-yaml']).toBeDefined();
    expect(ov['brace-expansion']).toBeDefined();
    expect(ov['browserslist']).toBeDefined();
    // 下限校验（防止有人手改回旧版）：解析 ^x.y.z 与已装版本
    const semverMin = (spec: string) => spec.replace(/^[^0-9]*/, '').split('.').map(Number);
    const gte = (a: string, min: number[]) => {
      const v = semverMin(a);
      for (let i = 0; i < 3; i += 1) {
        if ((v[i] ?? 0) > min[i]) return true;
        if ((v[i] ?? 0) < min[i]) return false;
      }
      return true;
    };
    const installed = (name: string) => readJson(`node_modules/${name}/package.json`).version;
    expect(gte(installed('fast-uri'), [3, 1, 9]), `fast-uri=${installed('fast-uri')}`).toBe(true);
    expect(gte(installed('js-yaml'), [4, 3, 2]), `js-yaml=${installed('js-yaml')}`).toBe(true);
    expect(gte(installed('brace-expansion'), [5, 0, 12]), `brace-expansion=${installed('brace-expansion')}`).toBe(true);
    expect(gte(installed('browserslist'), [4, 29, 3]), `browserslist=${installed('browserslist')}`).toBe(true);
  });

  it('锁2：shadcn 是 CLI，不许回到运行时依赖（生产安装不该带它）', () => {
    expect(PKG.dependencies?.shadcn).toBeUndefined();
    expect(PKG.devDependencies?.shadcn).toBeDefined();
    // 作用面反证：src/ 与 server/ 都不许 import shadcn
    const walk = (dir: string): string[] => {
      const out: string[] = [];
      if (!fs.existsSync(dir)) return out;
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const abs = path.join(dir, ent.name);
        if (ent.isDirectory()) out.push(...walk(abs));
        else if (/\.(ts|tsx|mts)$/.test(ent.name)) out.push(abs);
      }
      return out;
    };
    const hits: string[] = [];
    for (const f of [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'server')), path.join(ROOT, 'server.ts')]) {
      const src = fs.readFileSync(f, 'utf8');
      if (/from ['"]shadcn(\/|['"])/.test(src) || /require\(['"]shadcn/.test(src)) hits.push(f);
    }
    expect(hits, `这些文件 import 了 shadcn：${hits.join(', ')}`).toEqual([]);
  });

  it('锁3：genai 不降级（<2.31 的版本带更多 MCP 侧告警）', () => {
    const spec = PKG.dependencies['@google/genai'];
    expect(spec).toMatch(/^\^2\.(3[1-9]|[4-9]\d)\./);
    const v = readJson('node_modules/@google/genai/package.json').version.split('.').map(Number);
    expect(v[0]).toBe(2);
    expect(v[1]).toBeGreaterThanOrEqual(31);
  });

  it('锁5（B3649）：测试运行器不许回退到带 advisory 的版本（vitest / @vitest/mocker ≥ 4.1.11）', () => {
    const gte = (v: string, min: number[]) => {
      const parts = v.replace(/^[^0-9]*/, '').split('.').map(Number);
      for (let i = 0; i < 3; i += 1) {
        if ((parts[i] ?? 0) > min[i]) return true;
        if ((parts[i] ?? 0) < min[i]) return false;
      }
      return true;
    };
    const spec = String(PKG.devDependencies?.vitest ?? '');
    // 声明下限：4.1.11 起修掉 advisory（比较三元组，别把 patch 当 minor）
    expect(gte(spec.replace(/^[^0-9]*/, ''), [4, 1, 11]), `declared=${spec}`).toBe(true);
    const installed = readJson('node_modules/vitest/package.json').version;
    expect(gte(installed, [4, 1, 11]), `vitest=${installed}`).toBe(true);
    const mocker = readJson('node_modules/@vitest/mocker/package.json').version;
    expect(gte(mocker, [4, 1, 11]), `@vitest/mocker=${mocker}`).toBe(true);
  });

  it('锁4：剩余 high 的"不可达"论证必须仍然成立——llm_client 只准用 generateContent 系列', () => {
    const src = fs.readFileSync(path.join(ROOT, 'server', 'llm_client.ts'), 'utf8');
    // 我们的用法（视觉/对话/流式）都是这三个 API
    expect(src).toMatch(/models\.generateContent\(/);
    expect(src).toMatch(/models\.generateContentStream\(/);
    // 反证：一旦有人引入 MCP 客户端/工具调用，本条的结论（"MCP 路径不可达"）立刻作废
    for (const bad of ['mcp', 'Mcp', 'MCP', 'callTool', 'listTools', 'tool(']) {
      expect(src.includes(bad), `llm_client.ts 出现了 ${bad} —— 剩余 4 项 high 的可达性论证需要重新评估`).toBe(false);
    }
  });
});
