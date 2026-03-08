import { Injectable, Logger } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { RoleName } from '../users/entities/role.entity';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Lesson } from '../lessons/entities/lesson.entity';
import { Question } from '../questions/entities/question.entity';
import { ELanguage } from '@/common/enums/language.enum';
import { Course } from '../courses/entities/course.entity';

@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
    @InjectRepository(Question)
    private readonly questionRepository: Repository<Question>,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
  ) { }

  async seedAdmin() {
    const adminEmail = this.configService.get<string>('ADMIN_EMAIL') || 'admin@bmwm.com';
    const adminPassword = this.configService.get<string>('ADMIN_PASSWORD') || 'password';

    const existingAdmin = await this.usersService.findByEmail(adminEmail);
    if (existingAdmin) {
      this.logger.log('Admin user already exists.');
      return;
    }

    this.logger.log('Seeding admin user...');

    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    await this.usersService.create(
      {
        fullName: 'System Admin',
        email: adminEmail,
        password: hashedPassword,
        isEmailVerified: true,
      },
      RoleName.ADMIN,
    );

    this.logger.log(`Admin user created with email: ${adminEmail}`);
  }

  async seedQuestions() {
    this.logger.log('Seeding quiz questions for all lessons...');

    const lessons = await this.lessonRepository.find({ relations: ['course', 'questions'] });

    for (const lesson of lessons) {
      if (lesson.questions.length > 0) {
        this.logger.log(`Skipping lesson: ${lesson.title} - already has ${lesson.questions.length} questions.`);
        continue;
      }

      this.logger.log(`Seeding questions for lesson: ${lesson.title}`);

      const questionsCount = Math.floor(Math.random() * 6) + 10; // 10 to 15 questions
      const questions: Question[] = [];

      for (let i = 1; i <= questionsCount; i++) {
        const question = this.questionRepository.create({
          course: lesson.course,
          lesson: lesson,
          text: `Sample question ${i} for lesson ${lesson.title}`,
          type: 'MCQ',
          options: [
            `Option A for question ${i}`,
            `Option B for question ${i}`,
            `Option C for question ${i}`,
            `Option D for question ${i}`,
          ],
          correctAnswers: [`Option A for question ${i}`],
          allowMultiple: false,
          language: lesson.course.languages?.[0] || ELanguage.EN,
        });
        questions.push(question);
      }

      await this.questionRepository.save(questions);
    }

    this.logger.log('Finished seeding questions.');
  }
}
