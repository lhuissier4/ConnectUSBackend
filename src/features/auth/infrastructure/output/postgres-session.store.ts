import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SessionStore } from '../../application/ports/session.store.port';
import { Session } from '../../domain/session';
import { SessionOrmEntity } from './orm/session.orm-entity';

@Injectable()
export class PostgresSessionStore implements SessionStore {
  constructor(
    @InjectRepository(SessionOrmEntity)
    private readonly repo: Repository<SessionOrmEntity>,
  ) {}

  async create(
    tokenHash: string,
    userId: number,
    idleSeconds: number,
    absoluteSeconds: number,
  ): Promise<Session> {
    const rows = await this.repo.query<SessionRow[]>(
      `INSERT INTO sessions (id, user_id, expires_at, absolute_expires_at)
       VALUES ($1, $2, now() + make_interval(secs => $3),
                       now() + make_interval(secs => $4))
       RETURNING id, user_id, created_at, expires_at, absolute_expires_at`,
      [tokenHash, userId, idleSeconds, absoluteSeconds],
    );
    return this.toSession(rows[0]);
  }

  async findValid(tokenHash: string): Promise<Session | null> {
    const rows = await this.repo.query<SessionRow[]>(
      `SELECT id, user_id, created_at, expires_at, absolute_expires_at
         FROM sessions
        WHERE id = $1 AND expires_at > now() AND absolute_expires_at > now()`,
      [tokenHash],
    );
    return rows.length ? this.toSession(rows[0]) : null;
  }

  async extend(tokenHash: string, idleSeconds: number): Promise<boolean> {
    // Instruction unique : pas de course entre lecture et écriture, une
    // session expirée n'est donc jamais « ressuscitée ». L'UPDATE est enveloppé
    // dans un CTE : TypeORM renvoie `[lignes, nombre]` pour un UPDATE direct,
    // alors qu'un SELECT renvoie simplement les lignes.
    const rows = await this.repo.query<unknown[]>(
      `WITH updated AS (
         UPDATE sessions
            SET expires_at = LEAST(now() + make_interval(secs => $2),
                                   absolute_expires_at)
          WHERE id = $1 AND expires_at > now() AND absolute_expires_at > now()
          RETURNING id
       )
       SELECT id FROM updated`,
      [tokenHash, idleSeconds],
    );
    return rows.length > 0;
  }

  async delete(tokenHash: string): Promise<void> {
    await this.repo.delete({ id: tokenHash });
  }

  async purgeExpired(): Promise<void> {
    await this.repo.query(
      `DELETE FROM sessions WHERE absolute_expires_at <= now()`,
    );
  }

  private toSession(row: SessionRow): Session {
    return new Session(
      row.id,
      Number(row.user_id),
      new Date(row.created_at),
      new Date(row.expires_at),
      new Date(row.absolute_expires_at),
    );
  }
}

interface SessionRow {
  id: string;
  user_id: string;
  created_at: Date | string;
  expires_at: Date | string;
  absolute_expires_at: Date | string;
}
