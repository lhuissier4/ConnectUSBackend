import { InMemoryLoginAttemptLimiter } from './in-memory-login-attempt-limiter';

describe('InMemoryLoginAttemptLimiter', () => {
  let now: number;
  let limiter: InMemoryLoginAttemptLimiter;

  beforeEach(() => {
    now = 1_000_000;
    limiter = new InMemoryLoginAttemptLimiter(() => now);
  });

  const fail = (email: string, ip: string, times: number) => {
    for (let i = 0; i < times; i++) limiter.recordFailure(email, ip);
  };

  it('autorise jusqu’à 5 échecs puis bloque la 6e tentative', () => {
    fail('a@x.fr', '1.1.1.1', 4);
    expect(limiter.retryAfterSeconds('a@x.fr', '1.1.1.1')).toBe(0);
    fail('a@x.fr', '1.1.1.1', 1);
    expect(limiter.retryAfterSeconds('a@x.fr', '1.1.1.1')).toBeGreaterThan(0);
  });

  it('reprend après la fenêtre d’une minute', () => {
    fail('a@x.fr', '1.1.1.1', 5);
    now += 59_000;
    expect(limiter.retryAfterSeconds('a@x.fr', '1.1.1.1')).toBeGreaterThan(0);
    now += 1_001;
    expect(limiter.retryAfterSeconds('a@x.fr', '1.1.1.1')).toBe(0);
  });

  it('compte les emails indépendamment (IP différentes)', () => {
    fail('a@x.fr', '1.1.1.1', 5);
    expect(limiter.retryAfterSeconds('a@x.fr', '2.2.2.2')).toBeGreaterThan(0);
    expect(limiter.retryAfterSeconds('b@x.fr', '2.2.2.2')).toBe(0);
  });

  it('compte les IP indépendamment (emails différents)', () => {
    for (let i = 0; i < 5; i++) limiter.recordFailure(`u${i}@x.fr`, '1.1.1.1');
    expect(
      limiter.retryAfterSeconds('nouveau@x.fr', '1.1.1.1'),
    ).toBeGreaterThan(0);
    expect(limiter.retryAfterSeconds('nouveau@x.fr', '2.2.2.2')).toBe(0);
  });

  it('calcule un Retry-After cohérent avec l’échec le plus ancien', () => {
    fail('a@x.fr', '1.1.1.1', 5);
    expect(limiter.retryAfterSeconds('a@x.fr', '1.1.1.1')).toBe(60);
    now += 20_000;
    expect(limiter.retryAfterSeconds('a@x.fr', '1.1.1.1')).toBe(40);
    now += 39_500;
    expect(limiter.retryAfterSeconds('a@x.fr', '1.1.1.1')).toBe(1);
  });

  it('remet à zéro le compteur de l’email sur succès', () => {
    fail('a@x.fr', '1.1.1.1', 4);
    limiter.recordSuccess('a@x.fr');
    fail('a@x.fr', '9.9.9.9', 4);
    expect(limiter.retryAfterSeconds('a@x.fr', '8.8.8.8')).toBe(0);
  });

  it('purge les entrées expirées à l’écriture', () => {
    fail('a@x.fr', '1.1.1.1', 5);
    now += 61_000;
    limiter.recordFailure('b@x.fr', '3.3.3.3');
    const internal = limiter as unknown as {
      byEmail: Map<string, number[]>;
      byIp: Map<string, number[]>;
    };
    expect([...internal.byEmail.keys()]).toEqual(['b@x.fr']);
    expect([...internal.byIp.keys()]).toEqual(['3.3.3.3']);
  });
});
