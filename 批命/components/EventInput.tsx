
import React, { useState, useEffect } from 'react';
import { Sparkles, User, Zap, Plus, Trash2, Users, MessageSquare } from 'lucide-react';
import { LifeEvent, RelativeInfo, DestinyMeta } from '../types.ts';

interface Pillar {
  stem: string;
  branch: string;
}

interface EventInputProps {
  onGenerate: (text: string, metadata: DestinyMeta) => void;
  isGenerating: boolean;
  initialMetadata?: DestinyMeta;
  theme?: 'dark' | 'light';
  events?: LifeEvent[];
}

const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const ZODIACS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
const MARRIAGE_STATUSES = ['未婚', '已婚', '离异', '丧偶'];
const RELATIVE_TYPES = ['父', '母', '兄', '弟', '姐', '妹', '子', '女', '配偶'];

const EventInput: React.FC<EventInputProps> = ({ onGenerate, isGenerating, initialMetadata, theme = 'dark' }) => {
  const [gender, setGender] = useState<'male' | 'female'>(initialMetadata?.gender || 'male');
  const [firstLuckYear, setFirstLuckYear] = useState(initialMetadata?.firstLuckYear || 1);
  const [marriageStatus, setMarriageStatus] = useState(initialMetadata?.marriageStatus || '未婚');
  
  const [relatives, setRelatives] = useState<RelativeInfo[]>(initialMetadata?.relatives || [
    { id: '1', type: '父', zodiac: '鸡', notes: '' },
    { id: '2', type: '母', zodiac: '马', notes: '' }
  ]);
  
  const [pillars, setPillars] = useState<Pillar[]>(initialMetadata?.pillars || [
    { stem: '甲', branch: '子' }, { stem: '丙', branch: '子' },
    { stem: '戊', branch: '寅' }, { stem: '丁', branch: '巳' },
  ]);

  // 外部六亲同步（需求⑤载入资料）：幂等合并新增行（按 id 或 type+notes 判重），
  // 不重挂载组件，保留用户未提交的编辑内容
  useEffect(() => {
    const incoming = initialMetadata?.relatives || [];
    if (incoming.length === 0) return;
    setRelatives(prev => {
      const merged = [...prev];
      for (const r of incoming) {
        const dup = merged.some(x => x.id === r.id || (x.type === r.type && x.notes === r.notes && r.notes));
        if (!dup) merged.push(r);
      }
      return merged;
    });
  }, [initialMetadata?.relatives]);

  const updatePillar = (index: number, field: keyof Pillar, value: string) => {
    const newPillars = [...pillars];
    newPillars[index] = { ...newPillars[index], [field]: value };
    setPillars(newPillars);
  };

  const addRelative = () => {
    const newRel: RelativeInfo = {
      id: Math.random().toString(36).substr(2, 9),
      type: '兄',
      zodiac: '鼠',
      notes: ''
    };
    setRelatives([...relatives, newRel]);
  };

  const updateRelative = (id: string, field: keyof RelativeInfo, value: string) => {
    setRelatives(relatives.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const removeRelative = (id: string) => {
    setRelatives(relatives.filter(r => r.id !== id));
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const pillarStr = pillars.map(p => p.stem + p.branch).join(' ');
    onGenerate(`推演四柱：${pillarStr}`, { 
      gender, 
      firstLuckYear, 
      pillars, 
      marriageStatus, 
      relatives
    });
  };

  const inputStyles = theme === 'dark' 
    ? 'bg-[#18181b] border-[#27272a] text-white' 
    : 'bg-slate-50 border-slate-200 text-slate-900';

  return (
    <div className="p-4 space-y-6">
      <form onSubmit={handleGenerate} className="space-y-6">
        {/* 基本属性 */}
        <section className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[9px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-1.5">
                <User size={10} className="text-indigo-500" /> 性别
              </label>
              <div className={`flex border rounded p-0.5 ${theme === 'dark' ? 'bg-[#0c0c0e] border-[#27272a]' : 'bg-slate-100 border-slate-200'}`}>
                <button type="button" onClick={() => setGender('male')} className={`flex-1 py-1 text-[10px] font-bold rounded-sm transition-all ${gender === 'male' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-500'}`}>男</button>
                <button type="button" onClick={() => setGender('female')} className={`flex-1 py-1 text-[10px] font-bold rounded-sm transition-all ${gender === 'female' ? 'bg-rose-600 text-white shadow-md' : 'text-gray-500'}`}>女</button>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[9px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-1.5">
                <Zap size={10} className="text-yellow-500" /> 起运岁数
              </label>
              <select value={firstLuckYear} onChange={(e) => setFirstLuckYear(parseInt(e.target.value))} className={`w-full border rounded p-1.5 text-xs outline-none font-mono ${inputStyles}`}>
                {Array.from({ length: 11 }).map((_, i) => <option key={i} value={i}>{i} 岁起运</option>)}
              </select>
            </div>
          </div>
        </section>

        {/* 四柱配置 */}
        <section className="space-y-2">
            <label className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">排盘四柱 (年/月/日/时)</label>
            <div className="grid grid-cols-4 gap-1.5">
              {['年', '月', '日', '时'].map((label, i) => (
                <div key={label} className="space-y-1">
                  <select value={pillars[i].stem} onChange={(e) => updatePillar(i, 'stem', e.target.value)} className={`w-full border rounded py-1 text-[10px] text-center font-bold outline-none ${inputStyles} text-indigo-500`}>
                    {STEMS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <select value={pillars[i].branch} onChange={(e) => updatePillar(i, 'branch', e.target.value)} className={`w-full border rounded py-1 text-[10px] text-center font-bold outline-none ${inputStyles} text-emerald-500`}>
                    {BRANCHES.map(b => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
              ))}
            </div>
        </section>

        {/* 六亲现实背景 */}
        <section className="space-y-3">
            <div className="flex justify-between items-center">
                <label className="text-[9px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-1.5">
                    <Users size={10} className="text-indigo-500" /> 现实因果背景
                </label>
                <button type="button" onClick={addRelative} className="text-indigo-500 hover:text-indigo-400">
                    <Plus size={12} />
                </button>
            </div>
            
            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 custom-scrollbar">
                <div className="space-y-1">
                  <span className="text-[8px] text-gray-500 font-mono">婚姻状态</span>
                  <select value={marriageStatus} onChange={(e) => setMarriageStatus(e.target.value)} className={`w-full border rounded px-2 py-1 text-[10px] outline-none ${inputStyles}`}>
                    {MARRIAGE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>

                {relatives.map((rel) => (
                    <div key={rel.id} className={`p-2 rounded border space-y-2 relative group ${theme === 'dark' ? 'bg-[#0c0c0e] border-[#27272a]' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="flex gap-2">
                            <select value={rel.type} onChange={(e) => updateRelative(rel.id, 'type', e.target.value)} className={`border text-[10px] font-bold rounded px-1.5 py-0.5 outline-none ${inputStyles} text-indigo-500`}>
                                {RELATIVE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                            <select value={rel.zodiac} onChange={(e) => updateRelative(rel.id, 'zodiac', e.target.value)} className={`border text-[10px] font-bold rounded px-1.5 py-0.5 outline-none ${inputStyles} text-emerald-500`}>
                                {ZODIACS.map(z => <option key={z} value={z}>{z}</option>)}
                            </select>
                            <button type="button" onClick={() => removeRelative(rel.id)} className="ml-auto text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={12}/></button>
                        </div>
                        <div className="flex items-center gap-2">
                            <MessageSquare size={10} className="text-gray-500 shrink-0"/>
                            <input 
                                placeholder="输入现实备注（如离异、贫富...）" 
                                value={rel.notes}
                                onChange={(e) => updateRelative(rel.id, 'notes', e.target.value)}
                                className="bg-transparent text-[10px] text-gray-400 outline-none w-full"
                            />
                        </div>
                    </div>
                ))}
            </div>
        </section>

        <button 
          type="submit" 
          disabled={isGenerating} 
          className="w-full py-3 rounded text-[10px] font-bold tracking-[0.2em] bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2 uppercase"
        >
            {isGenerating ? <Sparkles size={12} className="animate-spin" /> : <Sparkles size={12} />}
            {isGenerating ? '算法链接中...' : '启动量化模拟'}
        </button>
      </form>
    </div>
  );
};

export default EventInput;
