'use client';

import { memo, useMemo } from 'react';
import katex from 'katex';

interface Segment {
  kind: 'text' | 'inline' | 'block';
  value: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderRich(text: string): string {
  const escaped = escapeHtml(text);
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
    .replace(/\n/g, '<br/>');
}

export function splitMath(source: string): Segment[] {
  const segments: Segment[] = [];
  let i = 0;
  let buffer = '';
  const flush = () => {
    if (buffer) {
      segments.push({ kind: 'text', value: buffer });
      buffer = '';
    }
  };
  while (i < source.length) {
    const ch = source[i];
    if (ch === '\\' && source[i + 1] === '$') {
      buffer += '$';
      i += 2;
      continue;
    }
    if (ch === '$' && source[i + 1] === '$') {
      const end = source.indexOf('$$', i + 2);
      if (end !== -1) {
        flush();
        segments.push({ kind: 'block', value: source.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }
    if (ch === '$') {
      let end = i + 1;
      while (end < source.length && source[end] !== '$') {
        if (source[end] === '\\') end++;
        end++;
      }
      if (end < source.length && end > i + 1 && source[end] === '$') {
        flush();
        segments.push({ kind: 'inline', value: source.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (ch === '\\' && source[i + 1] === '(') {
      const end = source.indexOf('\\)', i + 2);
      if (end !== -1) {
        flush();
        segments.push({ kind: 'inline', value: source.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }
    if (ch === '\\' && source[i + 1] === '[') {
      const end = source.indexOf('\\]', i + 2);
      if (end !== -1) {
        flush();
        segments.push({ kind: 'block', value: source.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }
    buffer += ch;
    i++;
  }
  flush();
  return segments;
}

export function renderMathToHtml(source: string): string {
  return splitMath(source)
    .map((segment) => {
      if (segment.kind === 'text') return renderRich(segment.value);
      try {
        return katex.renderToString(segment.value.trim(), {
          displayMode: segment.kind === 'block',
          throwOnError: false,
          strict: 'ignore',
          output: 'html',
          trust: false
        });
      } catch {
        return `<span class="katex-error">${escapeHtml(segment.value)}</span>`;
      }
    })
    .join('');
}

interface MathTextProps {
  text: string;
  className?: string;
  as?: 'div' | 'span' | 'p';
}

function MathTextBase({ text, className = '', as = 'div' }: MathTextProps) {
  const html = useMemo(() => renderMathToHtml(text), [text]);
  const classes = `math-text ${className}`.trim();
  if (as === 'span') {
    return <span className={classes} dangerouslySetInnerHTML={{ __html: html }} />;
  }
  if (as === 'p') {
    return <p className={classes} dangerouslySetInnerHTML={{ __html: html }} />;
  }
  return <div className={classes} dangerouslySetInnerHTML={{ __html: html }} />;
}

const MathText = memo(MathTextBase);
export default MathText;
