import { Column, Entity, PrimaryColumn } from 'typeorm';

// Sessions closed by the user before their token expired
@Entity('closed_sessions', { schema: 'public' })
export class ClosedSession {
  @PrimaryColumn('uuid', { name: 'id_session' })
  idSession: string;

  @Column('timestamp with time zone', { name: 'expires_at' })
  expiresAt: Date;
}
