
import React, { useRef, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import ClauseIdWarning from './ClauseIdWarning';
import ErrorNotice from './ErrorNotice';
import { markdownToSafeHtml } from '../utils/export_html.ts';
import { planCanvasExport } from '../utils/pdf_export_plan.ts';
import { Bot, Loader2, RefreshCw, Terminal, FileText, Maximize2, Minimize2, AlertCircle, MessageSquarePlus, Send, Download, FileDown } from 'lucide-react';
import { AnalysisStatus } from '../types.ts';
/**
 * B5074 —— PDF 导出库（`jspdf` + `html2canvas`，合计 ~550KB）改为**点击时动态 import**。
 *
 * 现场：`批命` 首屏主 chunk **1,650.96 kB**（gzip 481.5 kB），Vite 直接告警“>500 kB”；
 * 而这两个库**只在「导出 PDF」按钮里用**，却不点也会先下载完。
 * 口径：**“只有点开才用”的能力不进首屏**（B3836 报告惰性化同族）。
 * 类型：用 `import type` 只为类型标注（编译后无 import）。
 */
import type { jsPDF as JsPDFType } from 'jspdf';

interface AnalysisPanelProps {
  status: AnalysisStatus;
  analysis: string;
  onAnalyze: (feedback?: string) => void;
  canAnalyze: boolean;
  theme?: 'dark' | 'light';
  feedbackHistory?: string[];
  /** B4278：失败原因（ERROR 状态下展示，避免空白页） */
  failure?: { title: string; hint: string; retryable?: boolean } | null;
  /** B4278：重试回调 */
  onRetry?: () => void;
}

const DimensionPieChart = ({ data }: { data: Record<string, number> }) => {
  const categories = Object.keys(data);
  const values = Object.values(data);
  const total = values.reduce((a, b) => a + b, 0);
  
  let currentAngle = 0;
  const size = 160;
  const center = size / 2;
  const radius = center - 10;
  const colors = ["#6366f1", "#10b981", "#f59e0b", "#f43f5e", "#8b5cf6", "#06b6d4"];

  return (
    <div className="flex flex-col md:flex-row items-center justify-center gap-8 my-6 p-4 bg-zinc-900/40 rounded-xl border border-white/5">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 drop-shadow-2xl">
        {categories.map((cat, i) => {
          const angle = (values[i] / total) * 360;
          const x1 = center + radius * Math.cos((currentAngle * Math.PI) / 180);
          const y1 = center + radius * Math.sin((currentAngle * Math.PI) / 180);
          currentAngle += angle;
          const x2 = center + radius * Math.cos((currentAngle * Math.PI) / 180);
          const y2 = center + radius * Math.sin((currentAngle * Math.PI) / 180);
          const largeArcFlag = angle > 180 ? 1 : 0;
          return (
            <path
              key={cat}
              d={`M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`}
              fill={colors[i % colors.length]}
              opacity={0.8}
              stroke="#000"
              strokeWidth={0.5}
            />
          );
        })}
        <circle cx={center} cy={center} r={radius * 0.4} fill="#0c0c0e" />
      </svg>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        {categories.map((cat, i) => (
          <div key={cat} className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colors[i % colors.length] }}></div>
            <span className="text-[10px] font-bold text-gray-400">{cat}:</span>
            <span className="text-[10px] font-mono text-indigo-400">{values[i]}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ status, analysis, onAnalyze, canAnalyze, theme = 'dark', feedbackHistory = [] , failure, onRetry }) => {
  const reportRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [showFeedbackInput, setShowFeedbackInput] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);

  useEffect(() => {
    if (containerRef.current && (status === AnalysisStatus.GENERATING_YEARS || status === AnalysisStatus.COMPLETING)) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [analysis, status]);

  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    setExporting('PDF');
    
    try {
      const element = reportRef.current;

      // B4286：命书可能长到数万 px，scale:2 会超过浏览器 canvas 上限（约 32767px）⇒ 空白/半截/抛错。
      // 先按高度预算决定倍率，必要时降采样；仍然超出则明确拒绝并给出可执行的替代方案。
      const plan = planCanvasExport(element.scrollHeight, 2);
      if (plan.mode === 'reject') {
        setExportError({ title: 'PDF 导出不可行', hint: plan.message });
        setExporting(null);
        return;
      }
      if (plan.message) {
        console.warn('[pdf] ' + plan.message, { cssHeight: element.scrollHeight, plan });
      }

      // 使用 html2canvas 将 HTML 转为图片，解决乱码的终极方案
      // B5074：**点击时才加载**这两个库（首屏省 ~550KB）
      const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
        import('jspdf'),
        import('html2canvas'),
      ]);
      const canvas = await html2canvas(element, {
        scale: plan.scale, // B4286：按预算降采样（默认 2）
        useCORS: true,
        backgroundColor: theme === 'dark' ? '#0c0c0e' : '#ffffff',
        logging: false,
        windowWidth: element.scrollWidth,
        windowHeight: element.scrollHeight
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const doc: JsPDFType = new jsPDF('p', 'mm', 'a4');
      
      const pdfWidth = doc.internal.pageSize.getWidth();
      const pdfHeight = doc.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      
      const ratio = pdfWidth / (imgWidth / plan.scale); // 除以实际采样倍率
      const contentHeight = (imgHeight / plan.scale) * ratio;
      
      let heightLeft = contentHeight;
      let position = 0;

      // 第一页
      doc.addImage(imgData, 'JPEG', 0, position, pdfWidth, contentHeight);
      heightLeft -= pdfHeight;

      // 如果有后续内容，循环添加分页
      while (heightLeft > 0) {
        position = heightLeft - contentHeight;
        doc.addPage();
        doc.addImage(imgData, 'JPEG', 0, position, pdfWidth, contentHeight);
        heightLeft -= pdfHeight;
      }

      doc.save(`天机神数命书_V97_${new Date().getTime()}.pdf`);
    } catch (err: any) { 
      console.error("PDF Export Error:", err);
      setExportError({ title: 'PDF 导出失败', hint: String(err?.message || '内容渲染异常。') });
    } finally {
      setExporting(null);
    }
  };

  const handleExportWord = () => {
    if (!analysis) return;
    setExporting('WORD');
    try {
      const header = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head><meta charset='utf-8'><title>天机神数命书</title><style>
      body { font-family: 'Times New Roman', 'Noto Serif SC', serif; line-height: 1.8; color: #333; }
      h1 { text-align: center; color: #4f46e5; border-bottom: 2px solid #4f46e5; padding-bottom: 10px; }
      h2 { color: #1e1b4b; border-left: 5px solid #4f46e5; padding-left: 10px; margin-top: 30px; }
      h3 { color: #4338ca; }
      p { margin-bottom: 15px; text-align: justify; }
      li { margin-bottom: 8px; }
      .footer { text-align: center; font-size: 9pt; color: #999; margin-top: 50px; border-top: 1px solid #eee; padding-top: 10px; }
      </style></head><body>`;
      
      const footer = `<div class="footer">天机不可泄露 · 慎之戒之<br/>Generated by LifeKline Terminal V97.0</div></body></html>`;
      
      // B4284：正文里的 HTML（模型可能输出 <script>/<img onerror>）必须先转义
      const htmlContent = markdownToSafeHtml(analysis);

      const source = header + htmlContent + footer;
      const blob = new Blob(['\ufeff', source], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `天机神数命书_V97_${new Date().getTime()}.doc`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      setExportError({ title: 'Word 导出失败', hint: '生成文件时出错，可重试或改用 PDF。' });
    } finally {
      setExporting(null);
    }
  };

  const components = {
    code({ node, inline, className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || '');
      if (!inline && match && match[1] === 'dimension') {
        try {
          const data = JSON.parse(String(children).replace(/\n/g, ""));
          return <DimensionPieChart data={data} />;
        } catch (e) {
          return <pre className={className} {...props}>{children}</pre>;
        }
      }
      return <code className={className} {...props}>{children}</code>;
    }
  };

  const [exportError, setExportError] = useState<{ title: string; hint: string } | null>(null);

  const getStatusText = () => {
    switch (status) {
      case AnalysisStatus.LOADING: return "正在建立时空链路...";
      case AnalysisStatus.GENERATING_METADATA: return "正在计算三法底层逻辑...";
      case AnalysisStatus.GENERATING_YEARS: return "正在推演百年全景矩阵...";
      case AnalysisStatus.COMPLETING: return "正在注入定数指引...";
      default: return "";
    }
  };

  return (
    <div className={`h-full flex flex-col relative transition-all duration-500 z-10 ${
      isExpanded ? 'fixed inset-4 shadow-2xl rounded-xl z-[100]' : ''
    } ${theme === 'dark' ? 'bg-[#09090b]' : 'bg-white'}`}>
      
      <div className={`flex justify-between items-center px-4 py-2 border-b shrink-0 ${
        theme === 'dark' ? 'bg-[#0c0c0e]/80 border-[#27272a]' : 'bg-slate-50 border-slate-200'
      }`}>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Bot size={14} className="text-indigo-500" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-gray-500">
              天机分析室 V97 {status !== AnalysisStatus.IDLE && status !== AnalysisStatus.SUCCESS && ` - ${status}`}
            </span>
          </div>
          {analysis && status === AnalysisStatus.SUCCESS && !exporting && (
            <div className="flex items-center gap-2 border-l border-zinc-800 ml-4 pl-4">
              <button onClick={handleExportPDF} className="text-[10px] text-indigo-500 hover:text-indigo-400 flex items-center gap-1 font-mono font-bold transition-colors">
                <FileText size={12} /> 高清 PDF
              </button>
              <button onClick={handleExportWord} className="text-[10px] text-emerald-500 hover:text-emerald-400 flex items-center gap-1 font-mono font-bold transition-colors">
                <FileDown size={12} /> 标准 WORD
              </button>
            </div>
          )}
          {exporting && (
             <div className="flex items-center gap-2 ml-4">
                <Loader2 size={10} className="text-indigo-500 animate-spin" />
                <span className="text-[9px] text-indigo-400 font-bold uppercase animate-pulse">正在生成 {exporting}...</span>
             </div>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          {analysis && status === AnalysisStatus.SUCCESS && (
            <button 
              onClick={() => setShowFeedbackInput(!showFeedbackInput)} 
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono font-bold border transition-all ${
                showFeedbackInput ? 'bg-indigo-600 text-white border-indigo-500' : 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20'
              }`}
            >
              <MessageSquarePlus size={12} /> 事实修正
            </button>
          )}
          <button onClick={() => setIsExpanded(!isExpanded)} className="p-1.5 rounded-md hover:bg-gray-800 text-gray-400 transition-colors">
            {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      <div ref={containerRef} className={`flex-1 overflow-y-auto relative custom-scrollbar ${theme === 'dark' ? 'bg-[#09090b]' : 'bg-slate-50'}`}>
        {status !== AnalysisStatus.IDLE && status !== AnalysisStatus.SUCCESS && status !== AnalysisStatus.ERROR && (
          <div className="sticky top-0 z-50 bg-indigo-600/10 backdrop-blur-md px-4 py-2 flex items-center gap-3 border-b border-indigo-500/20">
            <Loader2 size={12} className="text-indigo-500 animate-spin" />
            <p className="text-[10px] font-mono uppercase text-indigo-500 font-bold tracking-widest">{getStatusText()}</p>
          </div>
        )}

        {exportError && (
          <div className="max-w-4xl mx-auto pt-6 px-4 lg:px-0">
            <ErrorNotice title={exportError.title} hint={exportError.hint} retryable={false} />
          </div>
        )}

        {status === AnalysisStatus.ERROR && (
          <div className="max-w-4xl mx-auto pt-6 px-4 lg:px-0">
            <ErrorNotice
              title={failure?.title || '推演失败'}
              hint={failure?.hint || 'AI 未返回可用结果，可稍后重试。'}
              retryable={failure?.retryable ?? true}
              onRetry={onRetry}
            />
          </div>
        )}

        {analysis && (
          <div className="max-w-4xl mx-auto py-8 px-4 lg:px-0">
            {feedbackHistory.length > 0 && (
              <div className="mb-6 p-4 bg-indigo-500/5 border border-indigo-500/20 rounded-lg">
                <h4 className="text-[10px] font-bold text-indigo-400 uppercase mb-2 flex items-center gap-2"><Bot size={10}/> 逻辑修正日志</h4>
                <ul className="space-y-1">
                  {feedbackHistory.map((f, i) => <li key={i} className="text-[10px] text-gray-500 font-serif">• {f}</li>)}
                </ul>
              </div>
            )}
            <div id="destiny-report-content" ref={reportRef} className={`p-6 lg:p-12 rounded-lg shadow-sm border font-serif leading-relaxed ${
              theme === 'dark' ? 'bg-[#0c0c0e] border-[#1f1f23] text-gray-300' : 'bg-white border-slate-200 text-slate-800'
            }`}>
              <article className={`prose prose-sm md:prose-base max-w-none ${theme === 'dark' ? 'prose-invert' : 'prose-slate'}`}>
                <div className="border-b border-indigo-500/20 pb-4 mb-8 text-center">
                   <h1 className="!text-2xl lg:!text-3xl font-black tracking-tighter">天机神数 · 传世终身全景命书</h1>
                   <p className="text-[9px] font-mono uppercase text-gray-500">System V97.0 | Quant-Destiny Algorithm</p>
                </div>
                <ClauseIdWarning text={analysis} />
                <ReactMarkdown components={components}>{analysis}</ReactMarkdown>
                {status === AnalysisStatus.SUCCESS && (
                  <div className="mt-12 pt-6 border-t border-indigo-500/10 text-center opacity-30 text-[9px] uppercase font-mono tracking-widest">
                    End of Transmission · 慎之戒之
                  </div>
                )}
              </article>
            </div>
          </div>
        )}

        {showFeedbackInput && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-full max-w-lg px-4">
            <div className={`shadow-2xl rounded-xl border p-4 backdrop-blur-xl flex flex-col gap-3 transition-all animate-in slide-in-from-bottom-4 ${
              theme === 'dark' ? 'bg-zinc-900/95 border-zinc-700' : 'bg-white/95 border-zinc-200'
            }`}>
               <div className="flex justify-between items-center">
                 <label className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">事实反馈 (辅助 ID 校准)</label>
                 <Bot size={12} className="text-indigo-500 animate-pulse"/>
               </div>
               <textarea 
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="例：2015年成婚，2018年因病住院。请依此校正神数刻度并重演..."
                  className={`w-full h-24 p-2 text-xs rounded bg-black/20 border border-white/10 outline-none focus:border-indigo-500 transition-colors ${theme === 'dark' ? 'text-white' : 'text-black'}`}
               />
               <div className="flex justify-end gap-2">
                  <button onClick={() => setShowFeedbackInput(false)} className="px-3 py-1.5 text-[10px] text-gray-500 hover:text-gray-300">取消</button>
                  <button onClick={() => { onAnalyze(feedback); setShowFeedbackInput(false); setFeedback(''); }} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-1.5 rounded text-[10px] font-bold flex items-center gap-2">
                    <Send size={12} /> 重新重构算法
                  </button>
               </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AnalysisPanel;
