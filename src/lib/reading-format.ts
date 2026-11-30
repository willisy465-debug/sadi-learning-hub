/**
 * Turns lesson text imported from Word into structured blocks.
 * The import keeps export markers ("Start of Activity", "View answer - ...") as plain
 * lines; these become boxes or are dropped. No lesson wording is changed.
 */
export type ReadingBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'media'; text: string }
  | { type: 'answer' }
  | { type: 'box'; kind: 'activity' | 'quote' | 'box'; title: string; blocks: ReadingBlock[] };

type Node = string | { marker: string; children: Node[] };

const START = /^Start of (.{1,30})$/i;
const END = /^End of (.{1,30})$/i;
const NOISE =
  /^(view (transcript|description|answer|discussion|comment|alternative)\b.*|uncaptioned figure|(media content|video content) is not available.*|start of \$1|end of \$1)$/i;
const ANSWER_PROMPT = /^provide your answer\W*$/i;
const BULLET = /^[•●▪◦·*–-]\s+/;

const LIST_ITEM_MAX = 180;
const HEADING_MAX = 75;
/** Longer runs are tables or glossaries, not lists. */
const LIST_MAX = 15;

function toTree(lines: string[]): Node[] {
  const root: Node[] = [];
  const stack: { marker: string; children: Node[] }[] = [{ marker: '', children: root }];
  for (const line of lines) {
    const start = line.match(START);
    const end = line.match(END);
    if (NOISE.test(line)) continue;
    if (start) {
      const node = { marker: start[1].trim().toLowerCase(), children: [] as Node[] };
      stack[stack.length - 1].children.push(node);
      stack.push(node);
    } else if (end) {
      // Close the matching section; ignore an end marker that was never opened.
      const name = end[1].trim().toLowerCase();
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].marker === name) {
          stack.length = i;
          break;
        }
      }
    } else {
      stack[stack.length - 1].children.push(line);
    }
  }
  return root;
}

const textLines = (nodes: Node[]): string[] =>
  nodes.flatMap((n) => (typeof n === 'string' ? [n] : textLines(n.children)));

function isHeading(line: string, next: Node | undefined): boolean {
  return (
    line.length <= HEADING_MAX &&
    /^[A-Z0-9‘“"]/.test(line) &&
    /[a-z]{3}/.test(line) &&
    !/^allow (about|approximately)/i.test(line) &&
    !/[.:;,!]$/.test(line) &&
    line.split(' ').length <= 11 &&
    typeof next === 'string' &&
    next.length > HEADING_MAX
  );
}

/** Lines after a "...:" lead-in that read as list items. */
function takeList(nodes: Node[], from: number): string[] {
  const items: string[] = [];
  for (let i = from; i < nodes.length; i++) {
    const line = nodes[i];
    if (typeof line !== 'string' || line.startsWith('### ') || ANSWER_PROMPT.test(line)) break;
    const lower = /^[a-z(]/.test(line);
    if (line.length > LIST_ITEM_MAX && !lower) break;
    // A full sentence after unpunctuated items is the next paragraph.
    if (!lower && /[.!]$/.test(line) && items.length > 0 && !/[.!]$/.test(items[0])) break;
    if (!lower && items.length > 0 && /^[a-z(]/.test(items[0])) break;
    if (/:$/.test(line)) break;
    items.push(line.replace(BULLET, ''));
    // "a / b / c." - the only item ending in a full stop closes the list
    if (lower && /\.$/.test(line) && items.length > 1) break;
  }
  return items;
}

function toBlocks(nodes: Node[]): ReadingBlock[] {
  const out: ReadingBlock[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];

    if (typeof node !== 'string') {
      if (/figure|media|table of/.test(node.marker)) {
        const caption = textLines(node.children).filter((l) => !/^(figure|video|audio)\s*\d*$/i.test(l)).join(' ');
        if (caption) out.push({ type: 'media', text: caption });
        continue;
      }
      const inner = toBlocks(node.children);
      if (inner.length === 0) continue;
      if (/question|answer|table|discussion/.test(node.marker)) {
        out.push(...inner); // structural only; keep the content in place
        continue;
      }
      const kind = /quote/.test(node.marker) ? 'quote' : /activity|saq|exercise/.test(node.marker) ? 'activity' : 'box';
      let title = '';
      if (kind !== 'quote') {
        const first = inner[0];
        if ((first.type === 'paragraph' || first.type === 'heading') && first.text.length <= 90 && !/[.:]$/.test(first.text)) {
          title = first.text;
          inner.shift();
        }
      }
      if (title || inner.length > 0) out.push({ type: 'box', kind, title, blocks: inner });
      continue;
    }

    if (node.startsWith('### ')) {
      out.push({ type: 'heading', text: node.replace(/^###\s*/, '') });
      continue;
    }
    if (ANSWER_PROMPT.test(node)) {
      if (out[out.length - 1]?.type !== 'answer') out.push({ type: 'answer' });
      continue;
    }
    if (BULLET.test(node)) {
      const items: string[] = [];
      let j = i;
      while (j < nodes.length && typeof nodes[j] === 'string' && BULLET.test(nodes[j] as string)) {
        items.push((nodes[j] as string).replace(BULLET, ''));
        j++;
      }
      out.push({ type: 'list', items });
      i = j - 1;
      continue;
    }
    if (isHeading(node, nodes[i + 1])) {
      out.push({ type: 'heading', text: node });
      continue;
    }
    out.push({ type: 'paragraph', text: node });
    if (/:$/.test(node)) {
      const items = takeList(nodes, i + 1);
      if (items.length >= 2 && items.length <= LIST_MAX) {
        out.push({ type: 'list', items });
        i += items.length;
      }
    }
  }
  return out;
}

export function formatReading(raw: string): ReadingBlock[] {
  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').replace(/\s+([:;,.])/g, '$1').trim())
    .filter(Boolean);
  return toBlocks(toTree(lines));
}
