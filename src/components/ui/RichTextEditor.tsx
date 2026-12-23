/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * D1：通用 WYSIWYG 富文本编辑器（TipTap v3 封装）。
 * 用途：命例库备注（D2）、后台文案管理（D3）、报告正文编辑（D4）共用；
 *       受控 value(HTML) ↔ onChange(html)，输出前经 sanitizeHtml 白名单清洗（防 XSS）。
 * 能力：工具栏（加粗/斜体/H1-H3/有序无序列表/引用/对齐/清格式/图片插入）、
 *       编辑区底部拖拽调整高度、图片点击选中后拖角调整尺寸（保持宽高比）。
 * 展示端：配套导出 RichTextRenderer（白名单渲染，dangerouslySetInnerHTML 安全注入）。
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  GripHorizontal,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Quote,
} from 'lucide-react';

/* ============================== 富文本白名单（防 XSS） ============================== */

/** 允许保留的标签（其余标签 unwrap 保留文本，事件属性/危险协议一律剔除） */
const ALLOWED_TAGS = new Set([
  'P', 'STRONG', 'EM', 'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'BLOCKQUOTE',
  'A', 'IMG', 'BR', 'SPAN', 'DIV', 'HR', 'CODE', 'PRE',
]);
const SAFE_HREF = /^(https?:|mailto:|tel:|#)/i;
const SAFE_SRC = /^(https?:|data:image\/)/i;

/** 白名单清洗：DOMParser 解析 → 非法标签 unwrap（保留文本）→ 危险属性/协议剔除 */
export function sanitizeHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return html; // SSR/非浏览器环境降级原样返回
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const cleanNode = (el: Element): void => {
    // 先递归清理子节点，再处理本节点属性（保证 unwrap 时子节点已被清洗）
    for (const child of Array.from(el.children)) {
      if (ALLOWED_TAGS.has(child.tagName)) {
        cleanNode(child);
      } else {
        cleanNode(child);
        child.replaceWith(...Array.from(child.childNodes)); // 非法标签 unwrap
      }
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (el.tagName === 'A' && name === 'href') {
        if (!SAFE_HREF.test(attr.value.trim())) el.removeAttribute(name);
      } else if (el.tagName === 'IMG' && name === 'src') {
        if (!SAFE_SRC.test(attr.value.trim())) el.removeAttribute(name);
      } else if (el.tagName === 'IMG' && (name === 'width' || name === 'height')) {
        const n = Number(attr.value);
        if (!Number.isFinite(n) || n <= 0) el.removeAttribute(name);
      } else if (el.tagName === 'A' && (name === 'target' || name === 'rel')) {
        // 允许 target/rel（TipTap 链接默认不生成，保留无害）
      } else {
        el.removeAttribute(name);
      }
    }
  };
  cleanNode(doc.body);
  return doc.body.innerHTML;
}

/** 白名单渲染器：展示端统一入口（D2/D3 列表与文案展示复用） */
export function RichTextRenderer({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  const safe = useMemo(() => sanitizeHtml(html), [html]);
  return <div className={className} dangerouslySetInnerHTML={{ __html: safe }} />;
}

/** HTML → 纯文本摘要（压缩空白），供搜索/导出等纯文本场景使用 */
export function htmlToPlainText(html: string): string {
  if (typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/* ============================== 编辑器组件 ============================== */

export interface RichTextEditorProps {
  /** 受控值（HTML 字符串） */
  value: string;
  /** 内容变化回调（已 sanitize） */
  onChange: (html: string) => void;
  /** 空态占位文案 */
  placeholder?: string;
  /** 初始编辑区高度（px），底部手柄可拖拽调整 */
  minHeight?: number;
  /** 拖拽高度上限 */
  maxHeight?: number;
  className?: string;
}

interface ToolbarState {
  bold: boolean;
  italic: boolean;
  h1: boolean;
  h2: boolean;
  h3: boolean;
  bulletList: boolean;
  orderedList: boolean;
  blockquote: boolean;
  alignLeft: boolean;
  alignCenter: boolean;
  alignRight: boolean;
  image: boolean;
}

const EMPTY_TOOLBAR: ToolbarState = {
  bold: false, italic: false, h1: false, h2: false, h3: false,
  bulletList: false, orderedList: false, blockquote: false,
  alignLeft: false, alignCenter: false, alignRight: false, image: false,
};

function Toolbar({
  editor,
  onInsertImage,
}: {
  editor: ReturnType<typeof useEditor>;
  onInsertImage: () => void;
}) {
  const s = useEditorState({
    editor,
    selector: ({ editor: ed }): ToolbarState => {
      if (!ed) return EMPTY_TOOLBAR;
      return {
        bold: ed.isActive('bold'),
        italic: ed.isActive('italic'),
        h1: ed.isActive('heading', { level: 1 }),
        h2: ed.isActive('heading', { level: 2 }),
        h3: ed.isActive('heading', { level: 3 }),
        bulletList: ed.isActive('bulletList'),
        orderedList: ed.isActive('orderedList'),
        blockquote: ed.isActive('blockquote'),
        alignLeft: ed.isActive({ textAlign: 'left' }),
        alignCenter: ed.isActive({ textAlign: 'center' }),
        alignRight: ed.isActive({ textAlign: 'right' }),
        image: ed.isActive('image'),
      };
    },
  });

  const btn = (active: boolean) =>
    `flex h-7 w-7 items-center justify-center rounded transition-colors ${
      active
        ? 'bg-slate-800/90 text-amber-400'
        : 'text-slate-300 hover:bg-slate-800/60 hover:text-amber-300'
    }`;

  const run = (fn: (ed: NonNullable<ReturnType<typeof useEditor>>) => void) => {
    if (!editor) return;
    fn(editor);
  };

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-theme-subtle bg-slate-900/50 px-1.5 py-1">
      <button type="button" title="加粗" className={btn(s.bold)} onClick={() => run((ed) => ed.chain().focus().toggleBold().run())}>
        <Bold className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="斜体" className={btn(s.italic)} onClick={() => run((ed) => ed.chain().focus().toggleItalic().run())}>
        <Italic className="h-3.5 w-3.5" />
      </button>
      <span className="mx-1 h-4 w-px bg-slate-700/60" />
      <button type="button" title="一级标题" className={btn(s.h1)} onClick={() => run((ed) => ed.chain().focus().toggleHeading({ level: 1 }).run())}>
        <Heading1 className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="二级标题" className={btn(s.h2)} onClick={() => run((ed) => ed.chain().focus().toggleHeading({ level: 2 }).run())}>
        <Heading2 className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="三级标题" className={btn(s.h3)} onClick={() => run((ed) => ed.chain().focus().toggleHeading({ level: 3 }).run())}>
        <Heading3 className="h-3.5 w-3.5" />
      </button>
      <span className="mx-1 h-4 w-px bg-slate-700/60" />
      <button type="button" title="无序列表" className={btn(s.bulletList)} onClick={() => run((ed) => ed.chain().focus().toggleBulletList().run())}>
        <List className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="有序列表" className={btn(s.orderedList)} onClick={() => run((ed) => ed.chain().focus().toggleOrderedList().run())}>
        <ListOrdered className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="引用" className={btn(s.blockquote)} onClick={() => run((ed) => ed.chain().focus().toggleBlockquote().run())}>
        <Quote className="h-3.5 w-3.5" />
      </button>
      <span className="mx-1 h-4 w-px bg-slate-700/60" />
      <button type="button" title="左对齐" className={btn(s.alignLeft)} onClick={() => run((ed) => ed.chain().focus().setTextAlign('left').run())}>
        <AlignLeft className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="居中" className={btn(s.alignCenter)} onClick={() => run((ed) => ed.chain().focus().setTextAlign('center').run())}>
        <AlignCenter className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="右对齐" className={btn(s.alignRight)} onClick={() => run((ed) => ed.chain().focus().setTextAlign('right').run())}>
        <AlignRight className="h-3.5 w-3.5" />
      </button>
      <span className="mx-1 h-4 w-px bg-slate-700/60" />
      <button type="button" title="插入图片" className={btn(false)} onClick={onInsertImage}>
        <ImagePlus className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="清除格式" className={btn(false)} onClick={() => run((ed) => ed.chain().focus().unsetAllMarks().clearNodes().run())}>
        <Eraser className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = '输入内容…',
  minHeight = 160,
  maxHeight = 720,
  className,
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Image.configure({ inline: false, allowBase64: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    onUpdate: ({ editor: ed }) => onChange(sanitizeHtml(ed.getHTML())),
  });

  // 受控同步：外部 value 变化时回灌编辑器（emitUpdate=false 防 onChange 回环）
  useEffect(() => {
    if (!editor) return;
    if (editor.getHTML() !== value) {
      editor.commands.setContent(value || '', { emitUpdate: false });
    }
  }, [editor, value]);

  // 编辑区高度（底部手柄拖拽调整）
  const [height, setHeight] = useState(minHeight);
  const resizeStart = useRef<{ y: number; h: number } | null>(null);
  const onResizeMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    resizeStart.current = { y: e.clientY, h: height };
    const onMove = (ev: MouseEvent) => {
      const rs = resizeStart.current;
      if (!rs) return;
      setHeight(Math.min(maxHeight, Math.max(minHeight, rs.h + (ev.clientY - rs.y))));
    };
    const onUp = () => {
      resizeStart.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // 图片选中态：读取 img 相对容器位置，用于渲染右下角拖角手柄
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [imgHandle, setImgHandle] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const imageSelected = useEditorState({
    editor,
    selector: ({ editor: ed }) => ed?.isActive('image') ?? false,
  });
  useEffect(() => {
    if (!editor || !imageSelected) {
      setImgHandle(null);
      return;
    }
    const read = () => {
      const container = containerRef.current;
      const img = editor.view.dom.querySelector('img.ProseMirror-selectednode') as HTMLImageElement | null;
      if (!container || !img) return;
      const r = img.getBoundingClientRect();
      const c = container.getBoundingClientRect();
      setImgHandle({ left: r.left - c.left, top: r.top - c.top, width: r.width, height: r.height });
    };
    const raf = requestAnimationFrame(read);
    return () => cancelAnimationFrame(raf);
  }, [editor, imageSelected]);

  const dragStart = useRef<{ x: number; y: number; w: number; h: number; left: number; top: number } | null>(null);
  const onHandleMouseDown = (e: React.MouseEvent) => {
    if (!editor || !imgHandle) return;
    e.preventDefault();
    e.stopPropagation();
    dragStart.current = { x: e.clientX, y: e.clientY, w: imgHandle.width, h: imgHandle.height, left: imgHandle.left, top: imgHandle.top };
    const onMove = (ev: MouseEvent) => {
      const ds = dragStart.current;
      if (!ds) return;
      const nw = Math.max(40, Math.round(ds.w + (ev.clientX - ds.x)));
      const nh = Math.max(24, Math.round((nw * ds.h) / ds.w));
      editor.chain().focus().updateAttributes('image', { width: nw, height: nh }).run();
      setImgHandle({ left: ds.left, top: ds.top, width: nw, height: nh });
    };
    const onUp = () => {
      dragStart.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // 图片插入：URL 表单 / 本地文件（base64 data URL）
  const [imagePop, setImagePop] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const insertImage = (src: string) => {
    if (!editor || !src.trim()) return;
    editor.chain().focus().setImage({ src: src.trim() }).run();
    setImagePop(false);
    setImageUrl('');
  };
  const onFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => insertImage(String(reader.result ?? ''));
    reader.readAsDataURL(file);
  };

  return (
    <div className={`rte-content overflow-hidden rounded-lg border border-theme-subtle bg-slate-950/60 ${className ?? ''}`}>
      <Toolbar editor={editor} onInsertImage={() => setImagePop((v) => !v)} />
      {imagePop && (
        <div className="flex items-center gap-1.5 border-b border-theme-subtle bg-slate-900/40 px-2 py-1.5">
          <input
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && insertImage(imageUrl)}
            placeholder="图片 URL，回车插入"
            className="h-6 min-w-0 flex-1 rounded border border-theme-subtle bg-slate-950/70 px-1.5 text-xs text-theme-1 outline-none placeholder:text-theme-3 focus:border-amber-500/40"
          />
          <button
            type="button"
            onClick={() => insertImage(imageUrl)}
            className="rounded border border-theme-subtle px-2 py-0.5 text-xs text-theme-2 hover:border-amber-500/40 hover:text-amber-300"
          >
            插入
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded border border-theme-subtle px-2 py-0.5 text-xs text-theme-2 hover:border-amber-500/40 hover:text-amber-300"
          >
            本地上传
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onFilePick} />
        </div>
      )}
      <div
        ref={containerRef}
        className="custom-scrollbar relative overflow-auto px-2.5 py-1"
        style={{ height: Math.max(minHeight, height) }}
      >
        <EditorContent editor={editor} />
        {imgHandle && (
          <div
            onMouseDown={onHandleMouseDown}
            title="拖拽调整图片尺寸"
            className="absolute z-10 h-3 w-3 cursor-nwse-resize rounded-[2px] border border-white/80 bg-amber-500 shadow"
            style={{ left: imgHandle.left + imgHandle.width - 6, top: imgHandle.top + imgHandle.height - 6 }}
          />
        )}
      </div>
      <div
        onMouseDown={onResizeMouseDown}
        title="拖拽调整编辑区高度"
        className="flex h-2.5 cursor-ns-resize items-center justify-center border-t border-theme-subtle bg-slate-900/60 text-slate-500 transition-colors hover:bg-amber-500/15 hover:text-amber-400"
      >
        <GripHorizontal className="h-3 w-3" />
      </div>
    </div>
  );
}
