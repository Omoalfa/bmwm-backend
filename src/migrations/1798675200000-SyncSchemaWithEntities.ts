import { MigrationInterface, QueryRunner } from "typeorm";

export class SyncSchemaWithEntities1798675200000 implements MigrationInterface {
    name = 'SyncSchemaWithEntities1798675200000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Columns the entities already relied on
        await queryRunner.query(`ALTER TABLE "lessons" ADD "description" text`);
        await queryRunner.query(`CREATE TYPE "public"."lessons_status_enum" AS ENUM('DRAFT', 'PUBLISHED')`);
        await queryRunner.query(`ALTER TABLE "lessons" ADD "status" "public"."lessons_status_enum" NOT NULL DEFAULT 'DRAFT'`);
        await queryRunner.query(`ALTER TABLE "lessons" ADD "deletedAt" TIMESTAMP`);
        await queryRunner.query(`ALTER TABLE "courses" ADD "isOngoing" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "courses" ADD "rejectionReason" character varying`);
        await queryRunner.query(`ALTER TABLE "courses" ALTER COLUMN "description" TYPE text`);
        await queryRunner.query(`CREATE TYPE "public"."enrollments_status_enum" AS ENUM('ACTIVE', 'COMPLETED', 'ARCHIVED')`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD "status" "public"."enrollments_status_enum" NOT NULL DEFAULT 'ACTIVE'`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD "isPassed" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD "isCompleted" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD "completedAt" TIMESTAMP`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD "attemptNumber" integer NOT NULL DEFAULT '1'`);
        await queryRunner.query(`ALTER TABLE "assessment_attempts" ADD "enrollmentId" uuid`);
        await queryRunner.query(`ALTER TABLE "assessment_attempts" ADD CONSTRAINT "FK_a9c5004d7871c8a1b19c9e2907a" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`UPDATE "assessment_attempts" a SET "enrollmentId" = e."id" FROM "enrollments" e WHERE e."studentId" = a."studentId" AND e."courseId" = a."courseId"`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "preferredLanguage" DROP DEFAULT`);

        // A course reset creates a second enrollment for the same student and course
        await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "UQ_1566a16b6323a3e3ade31a02c9b"`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "UQ_46a12dec78a4f28f30e74cb5b3d" UNIQUE ("studentId", "courseId", "attemptNumber")`);

        // Many students can be on the same lesson
        await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "UQ_88445ac53c863b2d3d5a7c68b6c"`);

        // Scores can be fractional; wrong OTP guesses are counted
        await queryRunner.query(`ALTER TABLE "assessment_attempts" ALTER COLUMN "score" TYPE double precision`);
        await queryRunner.query(`ALTER TABLE "users" ADD "otpAttempts" integer NOT NULL DEFAULT '0'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "otpAttempts"`);
        await queryRunner.query(`ALTER TABLE "assessment_attempts" ALTER COLUMN "score" TYPE integer USING round("score")::integer`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "UQ_88445ac53c863b2d3d5a7c68b6c" UNIQUE ("currentLessonId")`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "UQ_46a12dec78a4f28f30e74cb5b3d"`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "UQ_1566a16b6323a3e3ade31a02c9b" UNIQUE ("studentId", "courseId")`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "preferredLanguage" SET DEFAULT 'EN'`);
        await queryRunner.query(`ALTER TABLE "assessment_attempts" DROP CONSTRAINT "FK_a9c5004d7871c8a1b19c9e2907a"`);
        await queryRunner.query(`ALTER TABLE "assessment_attempts" DROP COLUMN "enrollmentId"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP COLUMN "attemptNumber"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP COLUMN "completedAt"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP COLUMN "isCompleted"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP COLUMN "isPassed"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP COLUMN "status"`);
        await queryRunner.query(`DROP TYPE "public"."enrollments_status_enum"`);
        await queryRunner.query(`ALTER TABLE "courses" ALTER COLUMN "description" TYPE character varying`);
        await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "rejectionReason"`);
        await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "isOngoing"`);
        await queryRunner.query(`ALTER TABLE "lessons" DROP COLUMN "deletedAt"`);
        await queryRunner.query(`ALTER TABLE "lessons" DROP COLUMN "status"`);
        await queryRunner.query(`DROP TYPE "public"."lessons_status_enum"`);
        await queryRunner.query(`ALTER TABLE "lessons" DROP COLUMN "description"`);
    }
}
