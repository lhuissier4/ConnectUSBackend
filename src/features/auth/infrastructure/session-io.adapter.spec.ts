import { buildAllowRequest } from './session-io.adapter';

describe('buildAllowRequest', () => {
  const allow = buildAllowRequest('https://app.example.org');
  const run = (origin?: string) => {
    const callback = jest.fn();
    allow({ headers: origin ? { origin } : {} }, callback);
    return callback.mock.calls[0] as [string | null, boolean];
  };

  it('accepte l’origine du front', () => {
    expect(run('https://app.example.org')).toEqual([null, true]);
  });

  it('refuse une origine différente', () => {
    const [error, success] = run('https://evil.example.com');
    expect(success).toBe(false);
    expect(error).toBeTruthy();
  });

  it('refuse un sous-domaine voisin', () => {
    expect(run('https://autre.example.org')[1]).toBe(false);
  });

  it('accepte l’absence d’Origin (la session reste exigée au handshake)', () => {
    expect(run(undefined)).toEqual([null, true]);
  });
});
