import { describe, expect, it } from 'vitest';
import { visitorIpHeaders } from './visitor-ip';

const h = (o: Record<string, string>) => new Headers(o);

describe('visitorIpHeaders', () => {
  it('passes the chain on and takes X-Real-IP from nginx', () => {
    expect(visitorIpHeaders(h({ 'x-forwarded-for': '203.0.113.7, 10.0.0.2', 'x-real-ip': '203.0.113.7' }))).toEqual({ 'X-Forwarded-For': '203.0.113.7, 10.0.0.2', 'X-Real-IP': '203.0.113.7' });
  });
  it('falls back to the last hop, or builds the chain from X-Real-IP', () => {
    expect(visitorIpHeaders(h({ 'x-forwarded-for': '198.51.100.1' }))).toEqual({ 'X-Forwarded-For': '198.51.100.1', 'X-Real-IP': '198.51.100.1' });
    expect(visitorIpHeaders(h({ 'x-real-ip': '2001:db8::1' }))).toEqual({ 'X-Forwarded-For': '2001:db8::1', 'X-Real-IP': '2001:db8::1' });
  });
  it('sends nothing when unknown and drops junk', () => {
    expect(visitorIpHeaders(h({}))).toEqual({});
    expect(visitorIpHeaders(h({ 'x-forwarded-for': '<script>, 192.0.2.4' }))).toEqual({ 'X-Forwarded-For': '192.0.2.4', 'X-Real-IP': '192.0.2.4' });
  });
});
