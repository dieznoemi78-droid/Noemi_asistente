import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  fontSize?: 'sm' | 'base' | 'lg';
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\((https?:\/\/[^\s)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`code-${keyIdx++}`}
          className="font-mono text-[0.87em] px-1.5 py-0.5 rounded bg-slate-200/75 dark:bg-slate-800 text-slate-900 dark:text-slate-100 break-words"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`bold-${keyIdx++}`} className="font-semibold text-slate-950 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={`em-${keyIdx++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(token);
      if (linkMatch) {
        parts.push(
          <a
            key={`link-${keyIdx++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 decoration-slate-400 hover:decoration-[var(--accent-primary)] text-[var(--accent-primary)] break-all"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="my-3 w-full max-w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 overflow-hidden">
      <div className="flex items-center justify-between px-3 sm:px-3.5 py-2 border-b border-slate-800 text-xs text-slate-400">
        <span className="font-mono truncate">{language || 'texto'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copiado' : 'Copiar'}</span>
        </button>
      </div>
      <pre className="p-3 sm:p-3.5 overflow-x-auto text-xs sm:text-[13px] leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, fontSize = 'base' }) => {
  const textSizeClass =
    fontSize === 'sm' ? 'text-[14px] leading-6' : fontSize === 'lg' ? 'text-[16px] leading-7' : 'text-[15px] leading-[1.65]';

  // Split by fenced code blocks first
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className={`min-w-0 max-w-full space-y-2.5 break-words ${textSizeClass}`}>
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const language = firstNewline === -1 ? '' : inner.slice(0, firstNewline).trim();
          const code = firstNewline === -1 ? inner : inner.slice(firstNewline + 1);
          return <CodeBlock key={`cb-${segIdx}`} language={language} code={code} />;
        }

        const lines = segment.split('\n');
        const nodes: React.ReactNode[] = [];
        let listItems: { ordered: boolean; text: string }[] = [];

        const flushList = (keyPrefix: string) => {
          if (listItems.length === 0) return;
          const isOrdered = listItems[0].ordered;
          const Tag = isOrdered ? 'ol' : 'ul';
          nodes.push(
            <Tag
              key={`${keyPrefix}-list`}
              className={`${isOrdered ? 'list-decimal' : 'list-disc'} pl-5 space-y-1`}
            >
              {listItems.map((item, idx) => (
                <li key={idx}>{renderInline(item.text)}</li>
              ))}
            </Tag>
          );
          listItems = [];
        };

        lines.forEach((rawLine, lineIdx) => {
          const line = rawLine.trimEnd();
          const key = `seg-${segIdx}-line-${lineIdx}`;

          const ulMatch = /^[-*]\s+(.*)$/.exec(line.trim());
          const olMatch = /^\d+\.\s+(.*)$/.exec(line.trim());

          if (ulMatch) {
            if (listItems.length > 0 && listItems[0].ordered) flushList(key);
            listItems.push({ ordered: false, text: ulMatch[1] });
            return;
          }
          if (olMatch) {
            if (listItems.length > 0 && !listItems[0].ordered) flushList(key);
            listItems.push({ ordered: true, text: olMatch[1] });
            return;
          }

          flushList(key);

          if (!line.trim()) {
            return;
          }

          if (line.startsWith('### ')) {
            nodes.push(
              <h4 key={key} className="font-display font-semibold text-base pt-1 text-slate-950 dark:text-white">
                {renderInline(line.slice(4))}
              </h4>
            );
          } else if (line.startsWith('## ')) {
            nodes.push(
              <h3 key={key} className="font-display font-semibold text-lg pt-1.5 text-slate-950 dark:text-white">
                {renderInline(line.slice(3))}
              </h3>
            );
          } else if (line.startsWith('# ')) {
            nodes.push(
              <h2 key={key} className="font-display font-bold text-xl pt-1.5 text-slate-950 dark:text-white">
                {renderInline(line.slice(2))}
              </h2>
            );
          } else {
            nodes.push(<p key={key}>{renderInline(line)}</p>);
          }
        });

        flushList(`seg-${segIdx}-end`);
        return <React.Fragment key={`seg-${segIdx}`}>{nodes}</React.Fragment>;
      })}
    </div>
  );
};
