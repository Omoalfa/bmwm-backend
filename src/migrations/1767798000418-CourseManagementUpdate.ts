import { MigrationInterface, QueryRunner } from "typeorm";

export class CourseManagementUpdate1767798000418 implements MigrationInterface {
    name = 'CourseManagementUpdate1767798000418'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "courses" DROP CONSTRAINT "FK_e6714597bea722629fa7d32124a"`);
        await queryRunner.query(`CREATE TABLE "course_instructors" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "isOwner" boolean NOT NULL DEFAULT false, "courseId" uuid, "instructorId" uuid, CONSTRAINT "PK_bc1d7eab424e6bd80d06f7a9282" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "language"`);
        await queryRunner.query(`DROP TYPE "public"."courses_language_enum"`);
        await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "instructorId"`);
        await queryRunner.query(`ALTER TABLE "instructor_profiles" ADD "rejectionReason" text`);
        await queryRunner.query(`ALTER TABLE "lessons" ADD "availableContentTypes" jsonb NOT NULL DEFAULT '[]'`);
        await queryRunner.query(`ALTER TABLE "courses" ADD "languages" jsonb NOT NULL DEFAULT '["EN"]'`);
        await queryRunner.query(`CREATE TYPE "public"."courses_status_enum" AS ENUM('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'REJECTED')`);
        await queryRunner.query(`ALTER TABLE "courses" ADD "status" "public"."courses_status_enum" NOT NULL DEFAULT 'DRAFT'`);
        await queryRunner.query(`ALTER TABLE "courses" ADD "submittedForReviewAt" TIMESTAMP`);
        await queryRunner.query(`ALTER TABLE "courses" ADD "publishedAt" TIMESTAMP`);
        await queryRunner.query(`ALTER TABLE "course_instructors" ADD CONSTRAINT "FK_c5acff0ea4e35de83fa1c625de0" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "course_instructors" ADD CONSTRAINT "FK_20a75894b36eef8c971432e87c4" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "course_instructors" DROP CONSTRAINT "FK_20a75894b36eef8c971432e87c4"`);
        await queryRunner.query(`ALTER TABLE "course_instructors" DROP CONSTRAINT "FK_c5acff0ea4e35de83fa1c625de0"`);
        await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "publishedAt"`);
        await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "submittedForReviewAt"`);
        await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "status"`);
        await queryRunner.query(`DROP TYPE "public"."courses_status_enum"`);
        await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "languages"`);
        await queryRunner.query(`ALTER TABLE "lessons" DROP COLUMN "availableContentTypes"`);
        await queryRunner.query(`ALTER TABLE "instructor_profiles" DROP COLUMN "rejectionReason"`);
        await queryRunner.query(`ALTER TABLE "courses" ADD "instructorId" uuid`);
        await queryRunner.query(`CREATE TYPE "public"."courses_language_enum" AS ENUM('AR', 'EN', 'MIXED')`);
        await queryRunner.query(`ALTER TABLE "courses" ADD "language" "public"."courses_language_enum" NOT NULL DEFAULT 'EN'`);
        await queryRunner.query(`DROP TABLE "course_instructors"`);
        await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "FK_e6714597bea722629fa7d32124a" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

}
