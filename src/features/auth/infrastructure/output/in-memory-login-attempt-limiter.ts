import { Injectable } from '@nestjs/common';
import { LoginAttemptLimiter } from '../../application/ports/login-attempt-limiter.port';

export const LOGIN_WINDOW_MS = 60_000;
export const LOGIN_MAX_FAILURES = 5;

/**
 * Fenêtre glissante d'une minute : au plus 5 échecs par email normalisé ET 5
 * par IP. Les compteurs vivent en mémoire de l'instance (cf. design : avec N
 * instances la limite devient N × 5). Les entrées expirées sont purgées à
 * l'écriture, sans tâche planifiée.
 */
@Injectable()
export class InMemoryLoginAttemptLimiter implements LoginAttemptLimiter {
  private readonly byEmail = new Map<string, number[]>();
  private readonly byIp = new Map<string, number[]>();

  constructor(private readonly now: () => number = Date.now) {}

  retryAfterSeconds(email: string, ip: string): number {
    const now = this.now();
    return Math.max(
      this.retryFor(this.byEmail.get(email), now),
      this.retryFor(this.byIp.get(ip), now),
    );
  }

  recordFailure(email: string, ip: string): void {
    const now = this.now();
    this.purge(now);
    this.push(this.byEmail, email, now);
    this.push(this.byIp, ip, now);
  }

  recordSuccess(email: string): void {
    this.byEmail.delete(email);
  }

  private retryFor(failures: number[] | undefined, now: number): number {
    const recent = (failures ?? []).filter((t) => now - t < LOGIN_WINDOW_MS);
    if (recent.length < LOGIN_MAX_FAILURES) return 0;
    // Le blocage cesse quand l'échec le plus ancien sort de la fenêtre,
    // ce qui libère une place sous le seuil.
    const oldestBlocking = recent[recent.length - LOGIN_MAX_FAILURES];
    return Math.max(
      1,
      Math.ceil((oldestBlocking + LOGIN_WINDOW_MS - now) / 1000),
    );
  }

  private push(map: Map<string, number[]>, key: string, now: number): void {
    const list = map.get(key) ?? [];
    list.push(now);
    map.set(key, list);
  }

  private purge(now: number): void {
    for (const map of [this.byEmail, this.byIp]) {
      for (const [key, times] of map) {
        const recent = times.filter((t) => now - t < LOGIN_WINDOW_MS);
        if (recent.length === 0) map.delete(key);
        else map.set(key, recent);
      }
    }
  }
}
