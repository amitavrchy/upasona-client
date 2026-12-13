// Scripture chatbot (F10): SSE parsing and answer assembly (unit-tested).

export type ChatStatus = 'answered' | 'not_found' | 'blocked' | 'refused' | 'error';
export type Source = { documentId: string; title: string; url: string | null; page: number | null; tradition: string; license: string };
export type Citation = Source & { n: number; citedText: string };
export type ChatEvent =
  | { event: 'meta'; data: { conversationId: string; messageId: string; sources: Source[] } }
  | { event: 'delta'; data: { text: string } }
  | { event: 'citation'; data: Citation }
  | { event: 'replace'; data: { text: string } }
  | { event: 'done'; data: { status: ChatStatus; messageId: string; conversationId: string; citations: Citation[] } }
  | { event: 'error'; data: { message: string } };

export type Conversation = { id: string; title: string | null; updatedAt: string };
export type StoredMessage = { id: string; question: string; answer: string | null; status: ChatStatus; citations: Citation[] | null; feedback: number | null; createdAt: string };
export type ConversationDetail = Conversation & { messages: StoredMessage[] };

/** One question and its (possibly streaming) answer. `marks` place citation numbers in the text. */
export type Turn = {
  key: string;
  question: string;
  text: string;
  marks: { at: number; n: number }[];
  citations: Citation[];
  sources: Source[];
  status: ChatStatus | null;
  messageId: string | null;
  conversationId: string | null;
  feedback: number | null;
  streaming: boolean;
  failed: string | null;
};

export const newTurn = (key: string, question: string): Turn => ({
  key,
  question,
  text: '',
  marks: [],
  citations: [],
  sources: [],
  status: null,
  messageId: null,
  conversationId: null,
  feedback: null,
  streaming: true,
  failed: null,
});

export const fromStored = (m: StoredMessage, conversationId: string): Turn => ({
  ...newTurn(m.id, m.question),
  text: m.answer ?? '',
  citations: m.citations ?? [],
  status: m.status,
  messageId: m.id,
  conversationId,
  feedback: m.feedback,
  streaming: false,
});

/** Split a chunk stream into SSE events; returns parsed events and the unfinished tail. */
export function parseSSE(buffer: string): { events: ChatEvent[]; rest: string } {
  const blocks = buffer.replace(/\r\n/g, '\n').split('\n\n');
  const rest = blocks.pop() ?? '';
  const events: ChatEvent[] = [];
  for (const block of blocks) {
    let event = 'message';
    const data: string[] = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
    }
    if (!data.length) continue;
    try {
      events.push({ event, data: JSON.parse(data.join('\n')) } as ChatEvent);
    } catch {
      /* skip malformed event */
    }
  }
  return { events, rest };
}

/** Apply one server event to a turn. */
export function applyEvent(turn: Turn, ev: ChatEvent): Turn {
  switch (ev.event) {
    case 'meta':
      return { ...turn, sources: ev.data.sources, messageId: ev.data.messageId, conversationId: ev.data.conversationId };
    case 'delta':
      return { ...turn, text: turn.text + ev.data.text };
    case 'citation': {
      const c = ev.data;
      const citations = turn.citations.some((x) => x.n === c.n) ? turn.citations : [...turn.citations, c];
      // A citation follows the text it supports: mark the current end (once per position).
      const dup = turn.marks.some((m) => m.at === turn.text.length && m.n === c.n);
      const marks = dup ? turn.marks : [...turn.marks, { at: turn.text.length, n: c.n }];
      return { ...turn, citations, marks };
    }
    case 'replace':
      return { ...turn, text: ev.data.text, marks: [], citations: [] };
    case 'done':
      return { ...turn, status: ev.data.status, messageId: ev.data.messageId, conversationId: ev.data.conversationId, citations: ev.data.citations.length ? ev.data.citations : turn.citations, streaming: false };
    case 'error':
      return { ...turn, failed: ev.data.message, streaming: false, status: 'error' };
  }
}

export type Segment = { text: string } | { n: number };
/** Text with citation numbers inserted at their positions. */
export function segments(text: string, marks: Turn['marks']): Segment[] {
  const out: Segment[] = [];
  let pos = 0;
  for (const m of [...marks].sort((a, b) => a.at - b.at)) {
    const at = Math.min(m.at, text.length);
    if (at > pos) out.push({ text: text.slice(pos, at) });
    out.push({ n: m.n });
    pos = Math.max(pos, at);
  }
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}

/** "Gita, p. 12" style label. */
export const citationLabel = (c: Pick<Source, 'title' | 'page'>, pageWord: string) => (c.page ? `${c.title}, ${pageWord} ${c.page}` : c.title);

/** Internal source links point at the library reader; web sources open as-is. */
export function sourceHref(c: Pick<Source, 'url' | 'documentId' | 'page'>): string | null {
  if (!c.url) return null;
  const m = /^upasona:(?:\/\/)?library\/([\w-]+)/.exec(c.url);
  if (m) return `/library/books/${m[1]}${c.page ? `?page=${c.page}` : ''}`;
  return /^https?:\/\//.test(c.url) ? c.url : null;
}
