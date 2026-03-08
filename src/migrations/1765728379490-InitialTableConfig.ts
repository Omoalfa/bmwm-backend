import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialTableConfig1765728379490 implements MigrationInterface {
    name = 'InitialTableConfig1765728379490'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."roles_name_enum" AS ENUM('STUDENT', 'INSTRUCTOR', 'ADMIN')`);
        await queryRunner.query(`CREATE TABLE "roles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" "public"."roles_name_enum" NOT NULL, CONSTRAINT "PK_c1433d71a4838793a49dcad46ab" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "passwordHash" character varying NOT NULL, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."questions_type_enum" AS ENUM('MCQ', 'TRUE_FALSE', 'SHORT_ANSWER')`);
        await queryRunner.query(`CREATE TABLE "questions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "text" character varying NOT NULL, "type" "public"."questions_type_enum" NOT NULL, "options" jsonb, "correctAnswers" text array NOT NULL, "allowMultiple" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "courseId" uuid, "lessonId" uuid, CONSTRAINT "PK_08a6d4b0f49ff300bf3a0ca60ac" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."lesson_contents_type_enum" AS ENUM('VIDEO', 'AUDIO', 'DOCUMENT')`);
        await queryRunner.query(`CREATE TABLE "lesson_contents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "type" "public"."lesson_contents_type_enum" NOT NULL, "sourceUrl" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "lessonId" uuid, CONSTRAINT "PK_d1b97652e81fe392bb9465cfb97" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "lessons" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying NOT NULL, "orderIndex" integer NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "courseId" uuid, CONSTRAINT "PK_9b9a8d455cac672d262d7275730" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."courses_language_enum" AS ENUM('AR', 'EN', 'MIXED')`);
        await queryRunner.query(`CREATE TABLE "courses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying NOT NULL, "description" character varying, "language" "public"."courses_language_enum" NOT NULL DEFAULT 'EN', "lessonQuestionCount" integer NOT NULL, "lessonMaxAttempts" integer NOT NULL, "lessonTimeLimitMin" integer, "finalQuestionCount" integer NOT NULL, "finalMaxAttempts" integer NOT NULL, "finalTimeLimitMin" integer NOT NULL, "passMark" integer NOT NULL, "isPublished" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "instructorId" uuid, CONSTRAINT "PK_3f70a487cc718ad8eda4e6d58c9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "enrollments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "enrolledAt" TIMESTAMP NOT NULL DEFAULT now(), "studentId" uuid, "courseId" uuid, CONSTRAINT "UQ_1566a16b6323a3e3ade31a02c9b" UNIQUE ("studentId", "courseId"), CONSTRAINT "PK_7c0f752f9fb68bf6ed7367ab00f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."assessment_attempts_type_enum" AS ENUM('LESSON', 'FINAL')`);
        await queryRunner.query(`CREATE TABLE "assessment_attempts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "type" "public"."assessment_attempts_type_enum" NOT NULL, "attemptNumber" integer NOT NULL, "startedAt" TIMESTAMP, "submittedAt" TIMESTAMP, "score" integer, "passed" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "studentId" uuid, "courseId" uuid, "lessonId" uuid, CONSTRAINT "PK_3761b6653b00f7df0ca4c1049ce" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "assessment_questions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "optionsSnapshot" jsonb, "orderIndex" integer NOT NULL, "attemptId" uuid, "questionId" uuid, CONSTRAINT "PK_b47caf1bca7fa7b888dd02cfe73" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "assessment_answers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "submittedAnswers" text array NOT NULL, "isCorrect" boolean, "assessmentQuestionId" uuid, CONSTRAINT "PK_4d2f9295a8a339ac0df29b1835b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "user_roles" ("user_id" uuid NOT NULL, "role_id" uuid NOT NULL, CONSTRAINT "PK_23ed6f04fe43066df08379fd034" PRIMARY KEY ("user_id", "role_id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_87b8888186ca9769c960e92687" ON "user_roles" ("user_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_b23c65e50a758245a33ee35fda" ON "user_roles" ("role_id") `);
        await queryRunner.query(`ALTER TABLE "questions" ADD CONSTRAINT "FK_a9d9e25d981da5f41a46949d25c" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "questions" ADD CONSTRAINT "FK_5ff5c21d36d6ad6083aa129d632" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lesson_contents" ADD CONSTRAINT "FK_eea7f6562a4c0e55f840ae61f2e" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lessons" ADD CONSTRAINT "FK_1a9ff2409a84c76560ae8a92590" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "FK_e6714597bea722629fa7d32124a" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "FK_bf3ba3dfa95e2df7388eb4589fd" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "FK_60dd0ae4e21002e63a5fdefeec8" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "assessment_attempts" ADD CONSTRAINT "FK_72f05778ab3b0e36266a4ab55e7" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "assessment_attempts" ADD CONSTRAINT "FK_480002ed7f49988866db488e715" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "assessment_attempts" ADD CONSTRAINT "FK_40c7719fdaa9aed8b3bf2252268" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "assessment_questions" ADD CONSTRAINT "FK_afde2e9e8f25e721164dc4cfdea" FOREIGN KEY ("attemptId") REFERENCES "assessment_attempts"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "assessment_questions" ADD CONSTRAINT "FK_dfbaf68c03a96a869fadbc7cbf8" FOREIGN KEY ("questionId") REFERENCES "questions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "assessment_answers" ADD CONSTRAINT "FK_638508c713ceca9f0be64c9a57f" FOREIGN KEY ("assessmentQuestionId") REFERENCES "assessment_questions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "user_roles" ADD CONSTRAINT "FK_87b8888186ca9769c960e926870" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "user_roles" ADD CONSTRAINT "FK_b23c65e50a758245a33ee35fda1" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user_roles" DROP CONSTRAINT "FK_b23c65e50a758245a33ee35fda1"`);
        await queryRunner.query(`ALTER TABLE "user_roles" DROP CONSTRAINT "FK_87b8888186ca9769c960e926870"`);
        await queryRunner.query(`ALTER TABLE "assessment_answers" DROP CONSTRAINT "FK_638508c713ceca9f0be64c9a57f"`);
        await queryRunner.query(`ALTER TABLE "assessment_questions" DROP CONSTRAINT "FK_dfbaf68c03a96a869fadbc7cbf8"`);
        await queryRunner.query(`ALTER TABLE "assessment_questions" DROP CONSTRAINT "FK_afde2e9e8f25e721164dc4cfdea"`);
        await queryRunner.query(`ALTER TABLE "assessment_attempts" DROP CONSTRAINT "FK_40c7719fdaa9aed8b3bf2252268"`);
        await queryRunner.query(`ALTER TABLE "assessment_attempts" DROP CONSTRAINT "FK_480002ed7f49988866db488e715"`);
        await queryRunner.query(`ALTER TABLE "assessment_attempts" DROP CONSTRAINT "FK_72f05778ab3b0e36266a4ab55e7"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "FK_60dd0ae4e21002e63a5fdefeec8"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "FK_bf3ba3dfa95e2df7388eb4589fd"`);
        await queryRunner.query(`ALTER TABLE "courses" DROP CONSTRAINT "FK_e6714597bea722629fa7d32124a"`);
        await queryRunner.query(`ALTER TABLE "lessons" DROP CONSTRAINT "FK_1a9ff2409a84c76560ae8a92590"`);
        await queryRunner.query(`ALTER TABLE "lesson_contents" DROP CONSTRAINT "FK_eea7f6562a4c0e55f840ae61f2e"`);
        await queryRunner.query(`ALTER TABLE "questions" DROP CONSTRAINT "FK_5ff5c21d36d6ad6083aa129d632"`);
        await queryRunner.query(`ALTER TABLE "questions" DROP CONSTRAINT "FK_a9d9e25d981da5f41a46949d25c"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_b23c65e50a758245a33ee35fda"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_87b8888186ca9769c960e92687"`);
        await queryRunner.query(`DROP TABLE "user_roles"`);
        await queryRunner.query(`DROP TABLE "assessment_answers"`);
        await queryRunner.query(`DROP TABLE "assessment_questions"`);
        await queryRunner.query(`DROP TABLE "assessment_attempts"`);
        await queryRunner.query(`DROP TYPE "public"."assessment_attempts_type_enum"`);
        await queryRunner.query(`DROP TABLE "enrollments"`);
        await queryRunner.query(`DROP TABLE "courses"`);
        await queryRunner.query(`DROP TYPE "public"."courses_language_enum"`);
        await queryRunner.query(`DROP TABLE "lessons"`);
        await queryRunner.query(`DROP TABLE "lesson_contents"`);
        await queryRunner.query(`DROP TYPE "public"."lesson_contents_type_enum"`);
        await queryRunner.query(`DROP TABLE "questions"`);
        await queryRunner.query(`DROP TYPE "public"."questions_type_enum"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TABLE "roles"`);
        await queryRunner.query(`DROP TYPE "public"."roles_name_enum"`);
    }

}
