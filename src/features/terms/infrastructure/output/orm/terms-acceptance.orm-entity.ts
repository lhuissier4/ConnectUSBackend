import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

@Entity('terms_acceptances')
@Unique('terms_acceptance_unique_per_version', ['userId', 'version'])
export class TermsAcceptanceOrmEntity {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ name: 'user_id', type: 'bigint' })
  userId: number;

  @Column({ length: 16 })
  version: string;

  @CreateDateColumn({ name: 'accepted_at', type: 'timestamp' })
  acceptedAt: Date;
}
