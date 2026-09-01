import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1700000000000 implements MigrationInterface {
    name = 'InitialSchema1700000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // No-op migration placeholder to maintain sequential timeline without table creation conflicts
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // No-op
    }
}
