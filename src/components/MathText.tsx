import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
  hideCloze?: boolean;
}

type Segment =
  | { kind: 'text'; value: string }
  | { kind: 'blockMath'; value: string }
  | { kind: 'inlineMath'; value: string }
  | { kind: 'cloze'; value: string }
  | { kind: 'bold'; value: string };

function tokenize(input: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\[\[[\s\S]+?\]\]|\*\*[^*\n]+?\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: input.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({ kind: 'blockMath', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      segments.push({ kind: 'inlineMath', value: token.slice(1, -1).trim() });
    } else if (token.startsWith('[[') && token.endsWith(']]')) {
      segments.push({ kind: 'cloze', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ kind: 'bold', value: token.slice(2, -2) });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: 'text', value: input.slice(lastIndex) });
  }
  return segments;
}

function renderKatexSafe(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return tex;
  }
}

export const MathText: React.FC<MathTextProps> = ({
  text,
  className = '',
  hideCloze = false,
}) => {
  const lines = useMemo(() => text.split('\n'), [text]);

  return (
    <div className={`space-y-1.5 leading-relaxed ${className}`}>
      {lines.map((line, lineIdx) => {
        const segments = tokenize(line);
        return (
          <div key={lineIdx} className="break-words">
            {segments.map((seg, segIdx) => {
              if (seg.kind === 'blockMath') {
                const html = renderKatexSafe(seg.value, true);
                return (
                  <div
                    key={segIdx}
                    className="my-2 overflow-x-auto"
                    dangerouslySetInnerHTML={{ __html: html }}
                  />
                );
              }
              if (seg.kind === 'inlineMath') {
                const html = renderKatexSafe(seg.value, false);
                return (
                  <span
                    key={segIdx}
                    className="inline-block align-baseline mx-0.5"
                    dangerouslySetInnerHTML={{ __html: html }}
                  />
                );
              }
              if (seg.kind === 'cloze') {
                return (
                  <span
                    key={segIdx}
                    className="inline-block px-1.5 py-0.5 mx-0.5 font-mono text-[0.9em] font-semibold border"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                    }}
                  >
                    {hideCloze ? '[ ••• ]' : seg.value}
                  </span>
                );
              }
              if (seg.kind === 'bold') {
                return (
                  <strong key={segIdx} className="font-semibold">
                    {seg.value}
                  </strong>
                );
              }
              return <React.Fragment key={segIdx}>{seg.value}</React.Fragment>;
            })}
          </div>
        );
      })}
    </div>
  );
};
