/**
 * 家庭成员录入公共组件（W3）
 *
 * HomeLayoutPanel 与 YangPanel 共用：角色/出生年月日时/性别，
 * 属相由出生年自动推导展示。紧凑深色样式与面板一致。
 */

import React from 'react';
import type { FamilyMember } from '../../engine/fengshui/yang/residential_layout_engine';
import { zodiacOfYear } from '../../utils/zodiac_cn'; // B2985：轻量纯工具直连，引擎链不再入面板首开

export interface FamilyMemberInputProps {
  members: FamilyMember[];
  onChange: (members: FamilyMember[]) => void;
  /** 新增成员默认角色 */
  defaultRole?: string;
  className?: string;
}

const inputCls = 'px-1.5 py-1 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-[10px] focus:border-amber-500/50 outline-none';

export default function FamilyMemberInput({ members, onChange, defaultRole = '成员', className = '' }: FamilyMemberInputProps) {
  const update = (i: number, patch: Partial<FamilyMember>) => {
    const arr = [...members];
    arr[i] = { ...arr[i], ...patch };
    onChange(arr);
  };

  const addMember = () => {
    onChange([...members, { role: defaultRole, birthYear: 1990, gender: 'male' }]);
  };

  return (
    <div className={className}>
      <div className="flex items-center justify-between">
        <label className="text-[10px] text-slate-500">家庭成员（角色 / 生年月日时 / 性别）</label>
        <button onClick={addMember} className="text-[10px] text-blue-400 hover:text-blue-300 cursor-pointer">+ 添加</button>
      </div>
      {members.map((m, i) => (
        <div key={i} className="mt-1.5 p-1.5 rounded bg-[#12122a] border border-[#2a2a4e]">
          <div className="flex gap-1.5 items-center">
            <input value={m.role} onChange={e => update(i, { role: e.target.value })} placeholder="角色" className={`w-16 ${inputCls}`} />
            <input type="number" value={m.birthYear} onChange={e => update(i, { birthYear: +e.target.value })} title="出生年" className={`w-14 ${inputCls}`} />
            <select value={m.gender} onChange={e => update(i, { gender: e.target.value as 'male' | 'female' })} className={`w-11 ${inputCls}`}>
              <option value="male">男</option><option value="female">女</option>
            </select>
            <span className="text-[11px] text-amber-400/80 shrink-0">属{m.zodiac || zodiacOfYear(m.birthYear)}</span>
            <button onClick={() => onChange(members.filter((_, idx) => idx !== i))} className="ml-auto text-red-400 text-[10px] cursor-pointer shrink-0">删除</button>
          </div>
          <div className="flex gap-1.5 items-center mt-1">
            <span className="text-[11px] text-slate-600 shrink-0">月/日/时</span>
            <input type="number" min={1} max={12} value={m.birthMonth ?? ''} placeholder="月"
              onChange={e => update(i, { birthMonth: e.target.value === '' ? undefined : +e.target.value })} className={`w-11 ${inputCls}`} />
            <input type="number" min={1} max={31} value={m.birthDay ?? ''} placeholder="日"
              onChange={e => update(i, { birthDay: e.target.value === '' ? undefined : +e.target.value })} className={`w-11 ${inputCls}`} />
            <input type="number" min={0} max={23} value={m.birthHour ?? ''} placeholder="时(0-23)"
              onChange={e => update(i, { birthHour: e.target.value === '' ? undefined : +e.target.value })} className={`w-16 ${inputCls}`} />
            <span className="text-[11px] text-slate-600">可选，精确八字用</span>
          </div>
        </div>
      ))}
    </div>
  );
}
