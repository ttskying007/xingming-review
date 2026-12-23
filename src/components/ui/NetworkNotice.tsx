/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3.2：统一「网络异常」提示条。
 * 用途：地图瓦片 / Overpass 镜像 / DEM 等外部服务失败降级路径的统一视觉提示，
 *       替代各处手写 warning 样式；深色主题 amber 警示，与既有 fs-toolbar 风格一致。
 * 用法：放置于地图/场景容器内（position: absolute 相对容器定位），或外层传 className。
 */
import { memo } from 'react';

export interface NetworkNoticeProps {
  /** 提示文案（默认给出通用说明） */
  message?: string;
  /** 可选的“重试”回调，传入则显示重试按钮 */
  onRetry?: () => void;
  /** 附加类名（用于自定义定位，如 "top-2 left-2"） */
  className?: string;
}

const DEFAULT_MESSAGE = '网络异常：外部地图/数据服务不可用，已自动降级备用源';

export const NetworkNotice = memo(function NetworkNotice({
  message = DEFAULT_MESSAGE,
  onRetry,
  className = 'top-2 left-2',
}: NetworkNoticeProps) {
  return (
    <div
      role="status"
      className={`absolute z-30 flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[10px] pointer-events-auto ${className}`}
      style={{
        background: 'rgba(120,53,15,0.92)',
        border: '1px solid rgba(245,158,11,0.5)',
        color: '#fcd34d',
        boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
      }}
    >
      <span>⚠ {message}</span>
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
          style={{ background: 'rgba(245,158,11,0.2)', border: '1px solid rgba(245,158,11,0.4)', color: '#fbbf24' }}
        >
          重试
        </button>
      )}
    </div>
  );
});
