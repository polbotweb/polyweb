/** H11 — analyseurs SPF / DKIM / DMARC et couverture DKIM de List-Unsubscribe (sans réseau). */
import { describe, expect, it } from 'vitest';
import { checkDkimRecord, checkDmarc, checkListUnsubscribeCoverage, checkSpf, defaultDkimSelectors, parseHeaders, worstLevel } from '@/core/ops/deliverability';

describe('SPF', () => {
  it('accepts -all / ~all, rejects missing, multiple, ?all, +all', () => {
    expect(checkSpf([['v=spf1 include:spf.brevo.com -all']]).level).toBe('ok');
    expect(checkSpf([['v=spf1 include:_spf.google.com ', '~all']]).code).toBe('softfail');
    expect(checkSpf([['google-site-verification=x']]).code).toBe('missing');
    expect(checkSpf([['v=spf1 -all'], ['v=spf1 ~all']]).code).toBe('multiple');
    expect(checkSpf([['v=spf1 ?all']]).level).toBe('error');
    expect(checkSpf([['v=spf1 +all']]).code).toBe('pass-all');
    expect(checkSpf([['v=spf1 redirect=_spf.example.org']]).level).toBe('ok');
  });
});

describe('DKIM record', () => {
  it('requires a non-empty public key', () => {
    expect(checkDkimRecord('s1', [['v=DKIM1; k=rsa; p=MIIBIjANBgkq']]).level).toBe('ok');
    expect(checkDkimRecord('s1', null).code).toBe('missing');
    expect(checkDkimRecord('s1', [['v=DKIM1; p=']]).code).toBe('revoked');
    expect(checkDkimRecord('s1', [['v=DKIM1; t=y; p=abc']]).code).toBe('testing');
  });
  it('picks provider selectors by default', () => {
    expect(defaultDkimSelectors('BREVO')).toContain('brevo1');
    expect(defaultDkimSelectors('RESEND')).toEqual(['resend']);
  });
});

describe('DMARC', () => {
  it('compares the policy with the expected minimum', () => {
    expect(checkDmarc([['v=DMARC1; p=reject; rua=mailto:d@example.org']], 'quarantine').level).toBe('ok');
    expect(checkDmarc([['v=DMARC1; p=none']], 'quarantine')).toMatchObject({ level: 'warn', code: 'weak-none' });
    expect(checkDmarc([['v=DMARC1; p=quarantine']], 'reject').level).toBe('error');
    expect(checkDmarc(null, 'none').code).toBe('missing');
  });
});

describe('List-Unsubscribe DKIM coverage (D3)', () => {
  const base = 'From: Polyweb <no-reply@example.org>\r\nList-Unsubscribe: <https://example.org/u/1>\r\nList-Unsubscribe-Post: List-Unsubscribe=One-Click\r\n';
  const sig = (h: string, d = 'example.org') => `DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed; d=${d}; s=s1;\r\n\th=from:to:subject:date:${h};\r\n\tbh=abc; b=def\r\n`;
  it('passes when a signature of the sender domain signs both headers', () => {
    expect(checkListUnsubscribeCoverage(`${sig('list-unsubscribe:list-unsubscribe-post')}${base}\r\nbody`, 'example.org').level).toBe('ok');
  });
  it('fails when the headers are not signed, absent, or signed by another domain', () => {
    expect(checkListUnsubscribeCoverage(`${sig('message-id')}${base}`, 'example.org').code).toBe('not-signed');
    expect(checkListUnsubscribeCoverage(`${sig('list-unsubscribe:list-unsubscribe-post', 'esp.net')}${base}`, 'example.org').code).toBe('no-signature');
    expect(checkListUnsubscribeCoverage(sig('list-unsubscribe'), 'example.org').code).toBe('header-missing');
  });
  it('unfolds headers and aggregates levels', () => {
    expect(parseHeaders('A: 1\r\n 2\r\nB: x\r\n\r\nC: body').get('a')).toEqual(['1 2']);
    expect(worstLevel([{ id: 'spf', level: 'ok', code: '' }, { id: 'dmarc', level: 'warn', code: '' }])).toBe('warn');
  });
});
