'use client';

import React, { useMemo } from 'react';
import { formatReading, type ReadingBlock } from '@/lib/reading-format';

export function ReadingBody({ text, onOpenNotes }: { text: string; onOpenNotes: () => void }) {
  const blocks = useMemo(() => formatReading(text), [text]);
  return <div className="reading-body">{render(blocks, onOpenNotes)}</div>;
}

function render(blocks: ReadingBlock[], onOpenNotes: () => void): React.ReactNode {
  return blocks.map((b, i) => {
    switch (b.type) {
      case 'heading':
        return <h2 key={i}>{b.text}</h2>;
      case 'paragraph':
        return <p key={i}>{b.text}</p>;
      case 'list':
        return (
          <ul key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        );
      case 'media':
        return (
          <p key={i} className="reading-media">
            {b.text}
          </p>
        );
      case 'answer':
        return (
          <p key={i}>
            <button type="button" onClick={onOpenNotes} className="btn-outline">
              Write your answer in Notes
            </button>
          </p>
        );
      case 'box':
        return b.kind === 'quote' ? (
          <blockquote key={i}>{render(b.blocks, onOpenNotes)}</blockquote>
        ) : (
          <section key={i} className={`reading-box ${b.kind === 'activity' ? 'reading-activity' : ''}`}>
            {b.title ? <h3>{b.title}</h3> : null}
            {render(b.blocks, onOpenNotes)}
          </section>
        );
    }
  });
}
