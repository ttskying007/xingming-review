/**
 * B4812 —— 探针的**导航点击**必须"点到了且切过去了"（不许 `{force:true}` + `.catch` 吞掉）。
 *
 * 由来（B4811 的类级复查）：`smoke_prod` 的面板步骤曾把 `click()` 的超时吞掉，
 * 随后读到的其实是**上一个面板**的内容 ⇒ 假绿。
 * 同样的写法在 5 个探针里也存在：
 * ```
 * const nav = page.locator('button, a').filter({ hasText: /^综合报告$/ }).first();
 * await nav.click({ force: true }).catch(() => {});
 * ```
 * `{force:true}` 会绕过可操作性检查、打在**遮挡层**上（B3453 已记：onClick 不执行），
 * 再被 `.catch` 吞掉 ⇒ 点击等于没发生，而脚本继续断言"当前页面"。
 *
 * 判据分两步（缺一不可）：
 *  1. 点击：先用可操作性点击，失败退 `dispatchEvent('click')`（DOM 层派发，绕开遮挡）；
 *  2. 确认：读侧栏激活项 `.nav-item-active`，**必须包含该 tab 名**才算切换成功。
 */

/** 标题/导航文案匹配（String 或 RegExp 都接受） */
function textMatcher(tab) {
  return typeof tab === 'string' ? new RegExp(`^\\s*${escapeRe(tab)}\\s*$`) : tab;
}
function escapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 点击导航并确认切换。
 * @returns {{ok:boolean, reason:string, clickMode:string, activeNav:string, found:number}}
 */
export async function gotoTab(page, tab, { timeout = 5000, settleMs = 2500 } = {}) {
  const loc = page.locator('nav button, aside button, button, a').filter({ hasText: textMatcher(tab) });
  const n = await loc.count().catch(() => 0);

  // 取第一个**可见**的候选（同名导航项常有 SideNav + 底部导航两份，后者在宽屏下隐藏）
  let el = null;
  for (let i = 0; i < n; i++) {
    const cand = loc.nth(i);
    if (await cand.isVisible().catch(() => false)) { el = cand; break; }
  }
  if (!el) {
    return { ok: false, reason: n === 0 ? '导航项未找到' : `导航项不可见（${n} 个候选全部隐藏）`, clickMode: 'none', activeNav: '', found: n };
  }

  let clickMode = 'actionability';
  let clickErr = '';
  try {
    await el.click({ timeout });
  } catch (e) {
    clickErr = String(e?.message ?? e).split('\n')[0].slice(0, 120);
    clickMode = 'dispatchEvent';
    try {
      await el.dispatchEvent('click');
    } catch (e2) {
      return { ok: false, reason: `点击失败：${clickErr || String(e2?.message ?? e2).slice(0, 80)}`, clickMode, activeNav: '', found: n };
    }
  }

  if (settleMs > 0) await page.waitForTimeout(settleMs);

  const activeNav = await page.evaluate(() => {
    const a = document.querySelector('.nav-item-active');
    return (a?.textContent || '').replace(/\s+/g, ' ').trim();
  });
  const expect = typeof tab === 'string' ? tab : String(tab);
  const switched = activeNav.includes(expect);
  return {
    ok: switched,
    reason: switched ? '' : `未切换（激活项="${activeNav.slice(0, 20)}"）`,
    clickMode,
    activeNav: activeNav.slice(0, 24),
    found: n,
  };
}
