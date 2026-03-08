import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUpdatedAtToEnrollement1772979187445 implements MigrationInterface {
    name = 'AddUpdatedAtToEnrollement1772979187445'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "enrollments" ADD "updatedAt" TIMESTAMP NOT NULL DEFAULT now()`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "enrollments" DROP COLUMN "updatedAt"`);
    }

}
