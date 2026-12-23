/**
 * B4776 —— 门店布局「推定输入 / 降级子块」横幅（**纯展示组件**，便于真实渲染验证）。
 *
 * 为什么抽成组件：内联在 `FengshuiStoreLayoutPanel` 的 `renderSection` 里，
 * 单测只能断言源码字符串（"写了"≠"渲染出来"，B4275/B4487 的教训）。
 * 抽出来之后可以用 jsdom 直接渲染两种输入，证明"有数据时一定显示、无数据时一定不显示"。
 */
import type { StoreLayoutNotices as Notices } from './store_layout_notices';

export default function StoreLayoutNotices({ notices }: { notices: Notices }) {
  const showProvenance = Boolean(notices.provenance);
  const degraded = notices.degraded ?? [];
  if (!showProvenance && degraded.length === 0) return null;
  return (
    <>
      {showProvenance && (
        <div
          data-testid="store_input_provenance"
          className="mb-2 rounded-lg border border-amber-600/40 bg-amber-950/20 px-2 py-1.5 text-[11px] text-amber-200"
          title="这些输入没有填写，引擎按默认值推算；填上后结果会随之变化"
        >
          ⚠ {notices.provenance}
        </div>
      )}
      {degraded.length > 0 && (
        <div
          data-testid="store_degraded_sections"
          className="mb-2 rounded-lg border border-amber-600/40 bg-amber-950/20 px-2 py-1.5 text-[11px] text-amber-200"
        >
          ⚠ 以下子块本次未产出：{degraded.join('；')}
          <span className="block text-[10px] text-amber-300/70">这是「计算失败」，不是「本店不需要」——可重试；仍失败请反馈</span>
        </div>
      )}
    </>
  );
}
