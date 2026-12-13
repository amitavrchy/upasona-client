import { describe, expect, it } from 'vitest';
import { applyEvent, citationLabel, fromStored, newTurn, parseSSE, segments, sourceHref, type Citation } from './chat';

const cite = (n: number): Citation => ({ n, documentId: 'd', title: 'Gita', url: null, page: 3, tradition: 'general', license: 'PD', citedText: 'x' });

describe('chat SSE', () => {
  it('parses events across chunk boundaries', () => {
    const a = parseSSE('event: delta\ndata: {"text":"Hel"}\n\nevent: del');
    expect(a.events).toEqual([{ event: 'delta', data: { text: 'Hel' } }]);
    const b = parseSSE(a.rest + 'ta\r\ndata: {"text":"lo"}\r\n\r\n');
    expect(b.events).toEqual([{ event: 'delta', data: { text: 'lo' } }]);
    expect(b.rest).toBe('');
    expect(parseSSE('event: x\ndata: {bad\n\n').events).toEqual([]);
  });
  it('assembles an answer with citation marks', () => {
    let t = newTurn('k', 'q');
    t = applyEvent(t, { event: 'meta', data: { conversationId: 'c', messageId: 'm', sources: [] } });
    t = applyEvent(t, { event: 'delta', data: { text: 'Duty matters.' } });
    t = applyEvent(t, { event: 'citation', data: cite(1) });
    t = applyEvent(t, { event: 'citation', data: cite(1) });
    t = applyEvent(t, { event: 'delta', data: { text: ' More.' } });
    t = applyEvent(t, { event: 'done', data: { status: 'answered', messageId: 'm', conversationId: 'c', citations: [cite(1)] } });
    expect(t.marks).toEqual([{ at: 13, n: 1 }]);
    expect(t.citations).toHaveLength(1);
    expect(t.streaming).toBe(false);
    expect(segments(t.text, t.marks)).toEqual([{ text: 'Duty matters.' }, { n: 1 }, { text: ' More.' }]);
  });
  it('replaces text for not-found and handles errors', () => {
    let t = applyEvent(newTurn('k', 'q'), { event: 'delta', data: { text: 'partial' } });
    t = applyEvent(t, { event: 'citation', data: cite(1) });
    t = applyEvent(t, { event: 'replace', data: { text: 'Not in the sources.' } });
    expect(t).toMatchObject({ text: 'Not in the sources.', marks: [], citations: [] });
    expect(applyEvent(newTurn('k', 'q'), { event: 'error', data: { message: 'boom' } })).toMatchObject({ failed: 'boom', streaming: false, status: 'error' });
  });
  it('maps stored messages and source links', () => {
    expect(fromStored({ id: 'm', question: 'q', answer: null, status: 'not_found', citations: null, feedback: -1, createdAt: '' }, 'c')).toMatchObject({ text: '', citations: [], feedback: -1, streaming: false, conversationId: 'c' });
    expect(citationLabel({ title: 'Gita', page: 3 }, 'p.')).toBe('Gita, p. 3');
    expect(sourceHref({ url: 'https://example.org/a', documentId: 'd', page: null })).toBe('https://example.org/a');
    expect(sourceHref({ url: 'javascript:alert(1)', documentId: 'd', page: null })).toBeNull();
    expect(sourceHref({ url: null, documentId: 'd', page: null })).toBeNull();
  });
});
