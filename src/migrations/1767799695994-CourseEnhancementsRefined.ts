import { MigrationInterface, QueryRunner } from "typeorm";

export class CourseEnhancementsRefined1767799695994 implements MigrationInterface {
    name = 'CourseEnhancementsRefined1767799695994'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "courses" ADD "coverPhotoUrl" character varying`);
        await queryRunner.query(`CREATE TYPE "public"."courses_level_enum" AS ENUM('BEGINNER', 'INTERMEDIATE', 'ADVANCED')`);
        await queryRunner.query(`ALTER TABLE "courses" ADD "level" "public"."courses_level_enum" NOT NULL DEFAULT 'BEGINNER'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "level"`);
        await queryRunner.query(`DROP TYPE "public"."courses_level_enum"`);
        await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "coverPhotoUrl"`);
    }

}
