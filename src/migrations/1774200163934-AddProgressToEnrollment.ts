import { MigrationInterface, QueryRunner } from "typeorm";

export class AddProgressToEnrollment1774200163934 implements MigrationInterface {
    name = 'AddProgressToEnrollment1774200163934'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "enrollments" ADD "progress" double precision NOT NULL DEFAULT '0'`);
        await queryRunner.query(`
            UPDATE enrollments e
            SET progress = (
                SELECT ROUND((COUNT(lc."lessonsId")::float / GREATEST(1, (SELECT COUNT(l.id) FROM lessons l WHERE l."courseId" = e."courseId"))) * 100)
                FROM lesson_completions lc
                JOIN lessons l ON lc."lessonsId" = l.id
                WHERE lc."usersId" = e."studentId" AND l."courseId" = e."courseId"
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "enrollments" DROP COLUMN "progress"`);
    }

}
