import { MigrationInterface, QueryRunner } from "typeorm";

export class AddInstructorProfileTable1767703968061 implements MigrationInterface {
    name = 'AddInstructorProfileTable1767703968061'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."instructor_profiles_status_enum" AS ENUM('PENDING', 'APPROVED', 'REJECTED')`);
        await queryRunner.query(`CREATE TYPE "public"."instructor_profiles_publishingaccess_enum" AS ENUM('REVIEW_REQUIRED', 'DIRECT_PUBLISH')`);
        await queryRunner.query(`CREATE TABLE "instructor_profiles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "bio" text, "qualifications" jsonb, "experience" jsonb, "status" "public"."instructor_profiles_status_enum" NOT NULL DEFAULT 'PENDING', "publishingAccess" "public"."instructor_profiles_publishingaccess_enum" NOT NULL DEFAULT 'REVIEW_REQUIRED', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "REL_88389b1a9b50b380ec8ee7d1c3" UNIQUE ("userId"), CONSTRAINT "PK_2316af0e9c1cbde4ff47291a975" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "users" ADD "resetPasswordToken" text`);
        await queryRunner.query(`ALTER TABLE "users" ADD "resetPasswordOtp" character varying(6)`);
        await queryRunner.query(`ALTER TABLE "users" ADD "resetPasswordExpiresAt" TIMESTAMP`);
        await queryRunner.query(`ALTER TABLE "instructor_profiles" ADD CONSTRAINT "FK_88389b1a9b50b380ec8ee7d1c3b" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "instructor_profiles" DROP CONSTRAINT "FK_88389b1a9b50b380ec8ee7d1c3b"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "resetPasswordExpiresAt"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "resetPasswordOtp"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "resetPasswordToken"`);
        await queryRunner.query(`DROP TABLE "instructor_profiles"`);
        await queryRunner.query(`DROP TYPE "public"."instructor_profiles_publishingaccess_enum"`);
        await queryRunner.query(`DROP TYPE "public"."instructor_profiles_status_enum"`);
    }

}
