import { AppDataSource } from '../../ormconfig';
import { User, Gender } from '../modules/users/entities/user.entity';
import { Role, RoleName } from '../modules/users/entities/role.entity';
import { InstructorProfile, InstructorStatus, PublishingAccess } from '../modules/users/entities/instructor-profile.entity';
import { ELanguage } from '@/common/enums/language.enum';
import { Course, CourseStatus, ECourseLevel } from '../modules/courses/entities/course.entity';
import { CourseInstructor } from '../modules/courses/entities/course-instructor.entity';
import { Lesson } from '../modules/lessons/entities/lesson.entity';
import { LessonContent } from '../modules/lesson-contents/entities/lesson-content.entity';
import * as bcrypt from 'bcrypt';

async function seedIslamicData() {
  await AppDataSource.initialize();

  const roleRepo = AppDataSource.getRepository(Role);
  const userRepo = AppDataSource.getRepository(User);
  const instructorProfileRepo = AppDataSource.getRepository(InstructorProfile);
  const courseRepo = AppDataSource.getRepository(Course);
  const courseInstructorRepo = AppDataSource.getRepository(CourseInstructor);
  const lessonRepo = AppDataSource.getRepository(Lesson);
  const lessonContentRepo = AppDataSource.getRepository(LessonContent);

  const roles = await roleRepo.find();
  const getRole = (name: RoleName) => roles.find(r => r.name === name);
  const instructorRole = getRole(RoleName.INSTRUCTOR);

  if (!instructorRole) {
    console.error('Instructor role not found.');
    await AppDataSource.destroy();
    return;
  }

  const dummyVideoUrl = 'https://www.youtube.com/watch?v=O7z0229JjD4&list=PLBZqCU9uHKVMOaLhLsQkzbiJn6PhqCchj&index=59';
  const dummyCoverUrl = 'https://images.unsplash.com/photo-1732584044835-6efdfd8df087?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D';
  const hashedPassword = await bcrypt.hash('Password123!', 10);

  const islamicCourses = [
    { title: 'Al-Ajrumiyyah: Introduction to Arabic Grammar', level: ECourseLevel.BEGINNER, lang: [ELanguage.EN, ELanguage.AR] },
    { title: 'Al-Bayquniyyah: Foundation of Hadith Science', level: ECourseLevel.BEGINNER, lang: [ELanguage.EN, ELanguage.AR] },
    { title: 'Al-Waraqat: Principles of Islamic Jurisprudence', level: ECourseLevel.INTERMEDIATE, lang: [ELanguage.EN, ELanguage.AR] },
    { title: 'Arba\'in Nawawi: 40 Hadiths of Imam Nawawi', level: ECourseLevel.BEGINNER, lang: [ELanguage.EN, ELanguage.YOR] },
    { title: 'Three Fundamental Principles (Thalathat al-Usul)', level: ECourseLevel.BEGINNER, lang: [ELanguage.EN, ELanguage.YOR] },
    { title: 'Explanation of Aqidah al-Wasitiyyah', level: ECourseLevel.INTERMEDIATE, lang: [ELanguage.EN, ELanguage.AR] },
    { title: 'Advanced Fiqh: Hashiyat at-Tahawi', level: ECourseLevel.ADVANCED, lang: [ELanguage.AR] },
    { title: 'Principles of Tafsir: Muqaddimah fi Usul at-Tafsir', level: ECourseLevel.INTERMEDIATE, lang: [ELanguage.EN, ELanguage.AR] },
    { title: 'Mastering the Arabic Language (Alfiyyah ibn Malik)', level: ECourseLevel.ADVANCED, lang: [ELanguage.AR] },
    { title: 'The Seerah: Detailed Life of Prophet Muhammad', level: ECourseLevel.BEGINNER, lang: [ELanguage.EN, ELanguage.YOR] },
  ];

  console.log('Starting Islamic Data seeding...');

  for (let i = 1; i <= 5; i++) {
    const instructor = userRepo.create({
      fullName: `Ustadh ${i}`,
      email: `instructor${i}@example.com`,
      password: hashedPassword,
      isEmailVerified: true,
      gender: Gender.MALE,
      roles: [instructorRole],
    });
    const savedInstructor = await userRepo.save(instructor);

    const profile = instructorProfileRepo.create({
      user: savedInstructor,
      bio: `Dedicated Islamic scholar and Ustadh with years of experience in teaching the heritage of Islam.`,
      status: InstructorStatus.APPROVED,
      publishingAccess: PublishingAccess.DIRECT_PUBLISH,
    });
    await instructorProfileRepo.save(profile);

    console.log(`Seeding courses for Ustadh ${i}...`);

    for (let j = 0; j < 5; j++) {
      const courseData = islamicCourses[(i - 1) * 2 + (j % 2)]; // Slightly varied assignment
      const course = courseRepo.create({
        title: `${courseData.title} (Batch ${i})`,
        description: `An in-depth study of ${courseData.title}, focusing on classical understanding and modern application.`,
        languages: courseData.lang,
        level: courseData.level,
        coverPhotoUrl: dummyCoverUrl,
        price: Math.floor(Math.random() * 4500001) + 500000, // Random price between 500000 and 5000000 kobo
        status: CourseStatus.PUBLISHED,
        isPublished: true,
        lessonQuestionCount: 5,
        lessonMaxAttempts: 3,
        lessonTimeLimitMin: 15,
        finalQuestionCount: 20,
        finalMaxAttempts: 2,
        finalTimeLimitMin: 60,
        passMark: 70,
      });
      const savedCourse = await courseRepo.save(course);

      const ci = courseInstructorRepo.create({
        course: savedCourse,
        instructor: savedInstructor,
        isOwner: true,
      });
      await courseInstructorRepo.save(ci);

      const numLessons = Math.floor(Math.random() * 6) + 10;
      for (let k = 1; k <= numLessons; k++) {
        const lesson = lessonRepo.create({
          title: `Lesson ${k}: Chapter ${k} - ${courseData.title}`,
          orderIndex: k,
          course: savedCourse,
          availableContentTypes: ['VIDEO'],
        });
        const savedLesson = await lessonRepo.save(lesson);

        const content = lessonContentRepo.create({
          lesson: savedLesson,
          type: 'VIDEO',
          sourceUrl: dummyVideoUrl,
        });
        await lessonContentRepo.save(content);
      }
    }
  }

  console.log('Islamic Data Seeding completed successfully!');
  await AppDataSource.destroy();
}

seedIslamicData();
