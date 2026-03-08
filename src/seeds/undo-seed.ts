import { AppDataSource } from '../../ormconfig';
import { User } from '../modules/users/entities/user.entity';
import { Course } from '../modules/courses/entities/course.entity';

async function undoSeed() {
  await AppDataSource.initialize();

  const userRepo = AppDataSource.getRepository(User);
  const courseRepo = AppDataSource.getRepository(Course);

  console.log('Starting undo seed...');

  // Identify our dummy instructors
  const dummyEmails = [
    'instructor1@example.com',
    'instructor2@example.com',
    'instructor3@example.com',
    'instructor4@example.com',
    'instructor5@example.com',
  ];

  for (const email of dummyEmails) {
    const user = await userRepo.findOne({
      where: { email },
      relations: ['instructorProfile', 'roles'],
    });

    if (user) {
      console.log(`Deleting instructor: ${email} and their associated data...`);

      // We can use cascading or manual deletion. 
      // Given the relations, deleting the user should trigger cascades if configured, 
      // but let's be explicit with courses linked to this instructor.

      const courses = await AppDataSource.createQueryBuilder()
        .select('course')
        .from(Course, 'course')
        .innerJoin('course.courseInstructors', 'ci')
        .where('ci.instructorId = :userId', { userId: user.id })
        .getMany();

      for (const course of courses) {
        console.log(`Deleting course: ${course.title}`);
        // Manual cleanup to ensure no orphaned lessons/contents if cascades aren't fully set
        await AppDataSource.query(`DELETE FROM "lesson_contents" WHERE "lessonId" IN (SELECT "id" FROM "lessons" WHERE "courseId" = $1)`, [course.id]);
        await AppDataSource.query(`DELETE FROM "lessons" WHERE "courseId" = $1`, [course.id]);
        await AppDataSource.query(`DELETE FROM "course_instructors" WHERE "courseId" = $1`, [course.id]);
        await courseRepo.delete(course.id);
      }

      await AppDataSource.query(`DELETE FROM "instructor_profiles" WHERE "userId" = $1`, [user.id]);
      await AppDataSource.query(`DELETE FROM "user_roles" WHERE "usersId" = $1`, [user.id]);
      await userRepo.delete(user.id);
    }
  }

  console.log('Undo seed completed!');
  await AppDataSource.destroy();
}

undoSeed();
