import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCertificatesUserFieldsAndCompletions1775000000000 implements MigrationInterface {
    name = 'AddCertificatesUserFieldsAndCompletions1775000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // 1. Add new columns to users table
        await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "bio" text`);
        await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "preferredLanguage" character varying DEFAULT 'EN'`);
        await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "avatar" text`);

        // 2. Add new columns to instructor_profiles table
        await queryRunner.query(`ALTER TABLE "instructor_profiles" ADD COLUMN IF NOT EXISTS "title" character varying`);
        await queryRunner.query(`ALTER TABLE "instructor_profiles" ADD COLUMN IF NOT EXISTS "avatar" text`);
        await queryRunner.query(`ALTER TABLE "instructor_profiles" ADD COLUMN IF NOT EXISTS "rejectionReason" text`);

        // 3. Drop existing lesson_completions if improperly structured and recreate to match entity
        await queryRunner.query(`DROP TABLE IF EXISTS "lesson_completions" CASCADE`);
        await queryRunner.query(`CREATE TABLE "lesson_completions" (
            "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
            "enrollmentId" uuid,
            "lessonId" uuid,
            "completedAt" TIMESTAMP NOT NULL DEFAULT now(),
            CONSTRAINT "UQ_lesson_completions_enrollment_lesson" UNIQUE ("enrollmentId", "lessonId"),
            CONSTRAINT "PK_lesson_completions_id" PRIMARY KEY ("id")
        )`);
        await queryRunner.query(`ALTER TABLE "lesson_completions" ADD CONSTRAINT "FK_lesson_completions_enrollment" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "lesson_completions" ADD CONSTRAINT "FK_lesson_completions_lesson" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE`);

        // 4. Create certificates table
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "certificates" (
            "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
            "certificateNumber" character varying NOT NULL,
            "studentId" uuid,
            "courseId" uuid,
            "grade" character varying,
            "verificationToken" character varying NOT NULL,
            "issueDate" TIMESTAMP NOT NULL DEFAULT now(),
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            CONSTRAINT "UQ_certificates_number" UNIQUE ("certificateNumber"),
            CONSTRAINT "UQ_certificates_token" UNIQUE ("verificationToken"),
            CONSTRAINT "UQ_certificates_student_course" UNIQUE ("studentId", "courseId"),
            CONSTRAINT "PK_certificates_id" PRIMARY KEY ("id")
        )`);
        await queryRunner.query(`ALTER TABLE "certificates" ADD CONSTRAINT "FK_certificates_student" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "certificates" ADD CONSTRAINT "FK_certificates_course" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop FKs and certificates
        await queryRunner.query(`ALTER TABLE "certificates" DROP CONSTRAINT IF EXISTS "FK_certificates_course"`);
        await queryRunner.query(`ALTER TABLE "certificates" DROP CONSTRAINT IF EXISTS "FK_certificates_student"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "certificates"`);

        // Drop lesson_completions
        await queryRunner.query(`ALTER TABLE "lesson_completions" DROP CONSTRAINT IF EXISTS "FK_lesson_completions_lesson"`);
        await queryRunner.query(`ALTER TABLE "lesson_completions" DROP CONSTRAINT IF EXISTS "FK_lesson_completions_enrollment"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "lesson_completions"`);

        // Drop added columns
        await queryRunner.query(`ALTER TABLE "instructor_profiles" DROP COLUMN IF EXISTS "rejectionReason"`);
        await queryRunner.query(`ALTER TABLE "instructor_profiles" DROP COLUMN IF EXISTS "avatar"`);
        await queryRunner.query(`ALTER TABLE "instructor_profiles" DROP COLUMN IF EXISTS "title"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "avatar"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "preferredLanguage"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "bio"`);
    }
}
