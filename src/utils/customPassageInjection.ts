/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 自定义条文注入初始化（R5）
 *
 * 启动时将「静态全集 + 用户自定义条文」经 passage_provider.injectPassages 合并注入，
 * 使条文引擎（passage_rule_engine / 台账 / 报告组装）自动消费自定义条文，无需重启分析管线。
 * 静态全集经动态 import 加载，避免 5000+ 条文进入主包。
 *
 * 订阅 customPassageStore 变化后自动重注入。vitest（node 环境）不执行 App.tsx，
 * 故本初始化仅在浏览器运行时触发；测试直接调用 injectPassages 验证。
 */

import { useCustomPassageStore, getCustomPassagesSnapshot } from '../stores/customPassageStore';
import type { FengshuiPassage } from '../engine/fengshui/passages/types';

let started = false;
/** 是否曾经注入过（决定清空时是否需要 reset 还原静态源） */
let injectedOnce = false;

/** R8 条文剥离构建标记（VITE_STRIP_PASSAGES=1 时 Vite 静态替换为 '1'） */
const STRIPPED = (import.meta as any).env?.VITE_STRIP_PASSAGES === '1';

/** 剥离构建下经 API 拉取的 generated 分片缓存（拉取成功后不再重复请求） */
let remoteGenerated: FengshuiPassage[] | null = null;
let fetchingRemote = false;

/** 剥离构建：授权后经 GET /api/license/passages/generated 拉取分片（失败静默，等下次触发重试） */
async function fetchStrippedGenerated(): Promise<FengshuiPassage[]> {
  if (remoteGenerated) return remoteGenerated;
  if (fetchingRemote) return [];
  fetchingRemote = true;
  try {
    const { useLicenseStore } = await import('../stores/licenseStore');
    const { token } = useLicenseStore.getState();
    const res = await fetch('/api/license/passages/generated', {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data.passages) && data.passages.length > 0) {
      remoteGenerated = data.passages as FengshuiPassage[];
      return remoteGenerated;
    }
    return [];
  } catch {
    return [];
  } finally {
    fetchingRemote = false;
  }
}

/** 用当前静态全集 + 远端分片（剥离构建）+ 自定义条文重建注入源 */
async function reinject(): Promise<void> {
  const custom = getCustomPassagesSnapshot();
  if (custom.length === 0 && !STRIPPED) {
    // 无自定义条文且非剥离构建：跳过注入，避免启动即拉 6900+ 条静态全集大 chunk。
    // 曾注入过又被清空时才需要 reset 还原静态源。
    if (injectedOnce) {
      const { resetInjectedPassages } = await import('../engine/fengshui/passages/passage_provider');
      resetInjectedPassages();
      injectedOnce = false;
    }
    return;
  }
  const [{ allFengshuiPassages, allGeneratedPassages }, { injectPassages }] = await Promise.all([
    import('../engine/fengshui/passages/index'),
    import('../engine/fengshui/passages/passage_provider'),
  ]);
  // R8 剥离构建：静态 generated 源为空 → 经鉴权 API 拉取分片补齐（未授权时拉取失败，
  // 引擎以基础条文集运行；授权/登录后 licenseStore 变化触发重注入补齐）
  const remote = STRIPPED && allGeneratedPassages.length === 0 ? await fetchStrippedGenerated() : [];
  // 自定义条文置后：id 唯一由 store 保证，同 id 时以自定义覆盖
  injectPassages([...allFengshuiPassages, ...remote, ...custom]);
  injectedOnce = true;
}

/** 应用启动时调用一次：首注入 + 订阅 store 变化重注入 */
export function initCustomPassageInjection(): void {
  if (started) return;
  started = true;
  void reinject();
  useCustomPassageStore.subscribe(() => {
    void reinject();
  });
  // R8 剥离构建：授权状态变化（登录/兑换/换发 token）后重试拉取分片
  if (STRIPPED) {
    void import('../stores/licenseStore').then(({ useLicenseStore }) => {
      useLicenseStore.subscribe(() => {
        if (!remoteGenerated) void reinject();
      });
    });
  }
}
