/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B2.3：构建时向 public/sw.js 注入缓存版本号，避免发布后旧 Service Worker
 * 继续缓存陈旧资源。
 *
 * 双文件约定：public/sw.template.js 为 SW 源码模板（git 跟踪），public/sw.js
 * 为构建产物（本脚本从模板生成），保证重复构建幂等、模板永不污染。
 *
 * 版本号规则：
 *  - git 可用：HEAD 短 hash（如 29e6f77）
 *  - 工作区有未提交变更：短 hash + 变更时间戳指纹（保证每次构建产物版本不同，
 *    即使 HEAD 未变）
 *  - git 不可用：回退时间戳版本并告警（计划风险 5）
 *
 * 用法：tsx scripts/inject_sw_version.ts（已挂入 package.json build 前置）
 * 导入测试：export 的 buildSwVersion / replaceSwVersion 为纯函数，供 vitest 断言。
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isBuildInputDirty } from "./lib/build_inputs.mjs";   // B5138：脏 = 构建输入脏

const SW_TEMPLATE_PATH = resolve(process.cwd(), "public/sw.template.js");
const SW_PATH = resolve(process.cwd(), "public/sw.js");
const PLACEHOLDER = "__SW_VERSION__";

/**
 * 计算 SW 缓存版本号（纯函数，可测试）。
 * @param gitHead git 短 hash，取不到时为 null
 * @param dirty 工作区是否有未提交变更
 * @param now 时间戳（毫秒），用于脏构建/回退场景
 * @returns 版本号，如 `29e6f77`、`29e6f77-d-k3f9a`、`ts-k3f9a`
 */
export function buildSwVersion(gitHead: string | null, dirty: boolean, now: number = Date.now()): string {
  const stamp = now.toString(36);
  if (!gitHead) return `ts-${stamp}`; // git 不可用：回退时间戳版本
  return dirty ? `${gitHead}-d-${stamp}` : gitHead;
}

/** 模板替换（纯函数，可测试）：把 sw.js 源码中的占位符替换为版本号 */
export function replaceSwVersion(source: string, version: string): string {
  return source.split(PLACEHOLDER).join(version);
}

function main(): void {
  let gitHead: string | null = null;
  let dirty = false;
  try {
    gitHead = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    /**
     * **B5138**：dirty 只看**构建输入**，不是"工作区有没有改动"。
     *
     * 旧实现：`git status --porcelain` 非空即 dirty ⇒ 本仓库里 `_test_logs/`、`docs/evidence/`、
     * `dist/` 几乎永远有改动 ⇒ **每次构建都带 `-d`**（实测 100%：`xmsy-dde5d55ad-d-mwy7zc6g`）。
     * 一个恒真的标记等于没有标记：真正"产物不是提交的代码"那种危险，被日常噪声掩掉了。
     * 现：与 `build_all.mjs` 同一判据（`lib/build_inputs.mjs`）。
     */
    const porcelain = execFileSync("git", ["status", "--porcelain", "--untracked-files=no"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    dirty = isBuildInputDirty(porcelain);
  } catch (err) {
    console.warn(`[sw-version] ⚠ git 不可用，回退时间戳版本（${(err as Error).message}）`);
  }
  const version = buildSwVersion(gitHead, dirty);
  const source = readFileSync(SW_TEMPLATE_PATH, "utf8");
  if (!source.includes(PLACEHOLDER)) {
    console.warn(`[sw-version] ⚠ ${SW_TEMPLATE_PATH} 未找到占位符 ${PLACEHOLDER}，跳过注入（请检查模板）`);
    process.exit(0);
  }
  writeFileSync(SW_PATH, replaceSwVersion(source, version));
  // 同步向 index.html 注入 build-id（前端启动时比对 localStorage 上次构建号，
  // 不一致自动整页重载一次——根治跨部署旧 chunk 残留会话：用户实测同一会话
  // 新旧两个 FengshuiStoreLayoutPanel chunk 混跑导致"修复不生效"假象）
  try {
    const htmlPath = resolve(process.cwd(), "index.html");
    let html = readFileSync(htmlPath, "utf8");
    const metaTag = `<meta name="build-id" content="${version}" />`;
    if (html.includes('name="build-id"')) {
      html = html.replace(/<meta name="build-id" content="[^"]*"\s*\/>/, metaTag);
    } else {
      html = html.replace("</title>", "</title>\n    " + metaTag);
    }
    writeFileSync(htmlPath, html);
    console.log(`[sw-version] ✅ index.html build-id 已注入：${version}`);
  } catch (err) {
    console.warn(`[sw-version] ⚠ index.html build-id 注入失败（不影响 SW）：${(err as Error).message}`);
  }
}

// 直接执行（tsx scripts/inject_sw_version.ts）时运行 main；被 vitest import 时不执行
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main();
}
