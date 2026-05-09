import { MigrationInterface, QueryRunner } from "typeorm";

export class AddIsActiveColumnToUserTable1774856078193 implements MigrationInterface {
    name = 'AddIsActiveColumnToUserTable1774856078193'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ADD "isActive" boolean NOT NULL DEFAULT true`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "isActive"`);
    }

}
