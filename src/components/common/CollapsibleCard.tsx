/**
 * 通用折叠卡片（G61 左侧输入栏"要点折叠、完整信息平铺"）
 *
 * 标题栏点击切换展开/收起；展开后内容完整平铺（不裁剪）。
 * 供阳宅/阴宅左侧参数栏分区使用，替换原先不可折叠的长卡片流。
 */

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export interface CollapsibleCardProps {
  /** 标题（文本或带图标的节点） */
  title: React.ReactNode;
  /** 默认展开（默认 true：要点默认可见，细节可收起） */
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

export default function CollapsibleCard({
  title, defaultOpen = true, children, className = '',
}: CollapsibleCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`glass-card rounded-xl p-3 ${className}`}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-1.5 text-left cursor-pointer select-none"
        title={open ? '收起该分区' : '展开该分区'}
      >
        <span className="text-xs font-bold text-slate-200">{title}</span>
        {open
          ? <ChevronUp className="w-3.5 h-3.5 ml-auto text-slate-500 shrink-0" />
          : <ChevronDown className="w-3.5 h-3.5 ml-auto text-slate-500 shrink-0" />}
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}
