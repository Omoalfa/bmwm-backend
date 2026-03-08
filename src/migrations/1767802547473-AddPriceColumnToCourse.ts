import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPriceColumnToCourse1767802547473 implements MigrationInterface {
    name = 'AddPriceColumnToCourse1767802547473'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "courses" ADD "price" integer NOT NULL DEFAULT '0'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "price"`);
    }

}
