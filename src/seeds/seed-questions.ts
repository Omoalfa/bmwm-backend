import { AppDataSource } from '../../ormconfig';
import { Course } from '../modules/courses/entities/course.entity';
import { Lesson } from '../modules/lessons/entities/lesson.entity';
import { Question } from '../modules/questions/entities/question.entity';
import { ELanguage } from '@/common/enums/language.enum';

async function seedQuestions() {
  await AppDataSource.initialize();

  const courseRepo = AppDataSource.getRepository(Course);
  const lessonRepo = AppDataSource.getRepository(Lesson);
  const questionRepo = AppDataSource.getRepository(Question);

  const courses = await courseRepo.find({ relations: ['lessons'] });

  console.log(`Found ${courses.length} courses to seed questions for...`);

  for (const course of courses) {
    console.log(`Seeding questions for course: ${course.title}`);

    // 1. Seed Questions for each Lesson (10 per lesson)
    for (const lesson of course.lessons) {
      const existingCount = await questionRepo.count({ where: { lesson: { id: lesson.id } } });
      if (existingCount >= 10) {
        console.log(`  Skipping lesson ${lesson.title} (already has ${existingCount} questions)`);
        continue;
      }

      const questionsToCreate = 10 - existingCount;
      console.log(`  Creating ${questionsToCreate} questions for lesson: ${lesson.title}`);

      for (let i = 1; i <= questionsToCreate; i++) {
        const type = i % 2 === 0 ? 'MCQ' : 'TRUE_FALSE';
        const options = type === 'MCQ'
          ? ['Option A', 'Option B', 'Option C', 'Option D']
          : ['True', 'False'];
        const correctAnswers = type === 'MCQ'
          ? ['Option A']
          : i % 4 === 0 ? ['False'] : ['True'];
        const correctAnswer = correctAnswers[0];

        const question = questionRepo.create({
          course,
          lesson,
          text: type === 'MCQ'
            ? `[ANSWER: ${correctAnswer}] Sample MCQ Question ${i} for ${lesson.title}: What is the primary focus of this chapter?`
            : `[ANSWER: ${correctAnswer}] Sample True/False Question ${i} for ${lesson.title}: ${lesson.title} covers the foundational aspects of ${course.title}.`,
          type,
          options,
          correctAnswers,
          allowMultiple: false,
          language: course.languages && course.languages.length > 0 ? course.languages[0] as ELanguage : ELanguage.EN,
        });
        await questionRepo.save(question);
      }
    }

    // 2. Seed Questions for Final Exam (10 per course, lesson: null)
    const existingFinalCount = await questionRepo.count({
      where: { course: { id: course.id }, lesson: { id: undefined } }
    });

    if (existingFinalCount >= 10) {
      console.log(`  Skipping final exam for ${course.title} (already has ${existingFinalCount} questions)`);
    } else {
      const finalQuestionsToCreate = 10 - existingFinalCount;
      console.log(`  Creating ${finalQuestionsToCreate} final exam questions for: ${course.title}`);

      for (let i = 1; i <= finalQuestionsToCreate; i++) {
        const type = i % 2 === 0 ? 'MCQ' : 'TRUE_FALSE';
        const options = type === 'MCQ'
          ? ['Summary A', 'Summary B', 'Summary C', 'Summary D']
          : ['True', 'False'];
        const correctAnswers = type === 'MCQ'
          ? ['Summary B']
          : i % 3 === 0 ? ['False'] : ['True'];
        const correctAnswer = correctAnswers[0];

        const question = questionRepo.create({
          course,
          lesson: null as any,
          text: type === 'MCQ'
            ? `[ANSWER: ${correctAnswer}] Final Exam MCQ ${i} for ${course.title}: Which of the following best summarizes the entire course?`
            : `[ANSWER: ${correctAnswer}] Final Exam True/False ${i} for ${course.title}: Students who complete this course will have a strong understanding of ${course.title}.`,
          type,
          options,
          correctAnswers,
          allowMultiple: false,
          language: course.languages && course.languages.length > 0 ? course.languages[0] as ELanguage : ELanguage.EN,
        });
        await questionRepo.save(question);
      }
    }
  }

  console.log('Seeding of questions completed successfully!');
  await AppDataSource.destroy();
}

seedQuestions().catch(err => {
  console.error('Error seeding questions:', err);
  process.exit(1);
});
