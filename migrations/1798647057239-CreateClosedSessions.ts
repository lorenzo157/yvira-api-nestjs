import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateClosedSessions1798647057239 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "closed_sessions" (
        "id_session" uuid NOT NULL,
        "expires_at" timestamp with time zone NOT NULL,
        CONSTRAINT "closed_sessions_pkey" PRIMARY KEY ("id_session")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "closed_sessions"`);
  }
}
