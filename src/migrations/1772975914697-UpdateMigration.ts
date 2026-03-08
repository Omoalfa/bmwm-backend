import { MigrationInterface, QueryRunner } from "typeorm";

export class UpdateMigration1772975914697 implements MigrationInterface {
    name = 'UpdateMigration1772975914697'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "lesson_completions" ("lessonsId" uuid NOT NULL, "usersId" uuid NOT NULL, CONSTRAINT "PK_07327c43a7f71587c9407104523" PRIMARY KEY ("lessonsId", "usersId"))`);
        await queryRunner.query(`CREATE INDEX "IDX_7bfb62cc5f303f5db8b636f72e" ON "lesson_completions" ("lessonsId") `);
        await queryRunner.query(`CREATE INDEX "IDX_c01a86ab51d9f06648a98ea6d4" ON "lesson_completions" ("usersId") `);
        await queryRunner.query(`CREATE TYPE "public"."questions_language_enum" AS ENUM('AR', 'EN', 'YOR')`);
        await queryRunner.query(`ALTER TABLE "questions" ADD "language" "public"."questions_language_enum" NOT NULL DEFAULT 'EN'`);
        await queryRunner.query(`ALTER TABLE "questions" ADD "updatedAt" TIMESTAMP NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD "currentLessonId" uuid`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "UQ_88445ac53c863b2d3d5a7c68b6c" UNIQUE ("currentLessonId")`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "FK_88445ac53c863b2d3d5a7c68b6c" FOREIGN KEY ("currentLessonId") REFERENCES "lessons"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lesson_completions" ADD CONSTRAINT "FK_7bfb62cc5f303f5db8b636f72e9" FOREIGN KEY ("lessonsId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "lesson_completions" ADD CONSTRAINT "FK_c01a86ab51d9f06648a98ea6d41" FOREIGN KEY ("usersId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "lesson_completions" DROP CONSTRAINT "FK_c01a86ab51d9f06648a98ea6d41"`);
        await queryRunner.query(`ALTER TABLE "lesson_completions" DROP CONSTRAINT "FK_7bfb62cc5f303f5db8b636f72e9"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "FK_88445ac53c863b2d3d5a7c68b6c"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "UQ_88445ac53c863b2d3d5a7c68b6c"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP COLUMN "currentLessonId"`);
        await queryRunner.query(`ALTER TABLE "questions" DROP COLUMN "updatedAt"`);
        await queryRunner.query(`ALTER TABLE "questions" DROP COLUMN "language"`);
        await queryRunner.query(`DROP TYPE "public"."questions_language_enum"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_c01a86ab51d9f06648a98ea6d4"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_7bfb62cc5f303f5db8b636f72e"`);
        await queryRunner.query(`DROP TABLE "lesson_completions"`);
    }

}
