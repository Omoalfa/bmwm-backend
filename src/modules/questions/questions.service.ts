import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Question } from './entities/question.entity';
import { CreateQuestionDto } from './dto/create-question.dto';
import * as ExcelJS from 'exceljs';
import { ELanguage } from '@/modules/courses/entities/course.entity';

@Injectable()
export class QuestionsService {
  constructor(
    @InjectRepository(Question)
    private readonly questionRepository: Repository<Question>,
  ) { }

  async create(createQuestionDto: CreateQuestionDto) {
    const question = this.questionRepository.create({
      ...createQuestionDto,
      course: { id: createQuestionDto.courseId } as any,
      lesson: createQuestionDto.lessonId ? ({ id: createQuestionDto.lessonId } as any) : undefined,
    });
    return await this.questionRepository.save(question);
  }

  async bulkUpload(
    file: Express.Multer.File,
    courseId: string,
    lessonId?: string,
  ) {
    const workbook = new ExcelJS.Workbook();

    try {
      if (file.mimetype === 'text/csv') {
        await workbook.csv.read(file.buffer as any);
      } else {
        await workbook.xlsx.load(file.buffer as any);
      }
    } catch (error) {
      throw new BadRequestException('Invalid file format. Please upload a valid CSV or XLSX file.');
    }

    const worksheet = workbook.getWorksheet(1);
    if (!worksheet) {
      throw new BadRequestException('Worksheet not found in file.');
    }

    const questions: any[] = [];

    // Assuming first row is header: Text | Type | Options | CorrectAnswers | AllowMultiple | Language
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Skip header

      const text = row.getCell(1).text;
      const type = row.getCell(2).text as 'MCQ' | 'TRUE_FALSE' | 'SHORT_ANSWER';
      const optionsStr = row.getCell(3).text;
      const correctAnswersStr = row.getCell(4).text;
      const allowMultiple = row.getCell(5).value === true || row.getCell(5).text.toLowerCase() === 'true';
      const language = (row.getCell(6).text as ELanguage) || ELanguage.EN;

      if (!text || !type || !correctAnswersStr) return;

      const options = optionsStr ? optionsStr.split(',').map(o => o.trim()) : [];
      const correctAnswers = correctAnswersStr.split(',').map(a => a.trim());

      questions.push({
        text,
        type,
        options,
        correctAnswers,
        allowMultiple,
        language,
        course: { id: courseId },
        lesson: lessonId ? { id: lessonId } : undefined,
      });
    });

    if (questions.length === 0) {
      throw new BadRequestException('No valid questions found in the file.');
    }

    const createdQuestions = this.questionRepository.create(questions);
    return await this.questionRepository.save(createdQuestions);
  }

  async findByLesson(lessonId: string) {
    return await this.questionRepository.find({
      where: { lesson: { id: lessonId } },
    });
  }

  async findByCourse(courseId: string) {
    // Returns all questions for the course (including lesson-specific ones)
    // for final exam selection
    return await this.questionRepository.find({
      where: { course: { id: courseId } },
    });
  }

  async findFinalExamQuestions(courseId: string) {
    // If we only want questions NOT attached to a lesson for final exam?
    // No, user said: "even questions with lessonId can be pull for final exam"
    // and "questions that are not attached to any lesson automatically becomes questions that can only be used in the final exams"
    return await this.questionRepository.find({
      where: { course: { id: courseId } }
    });
  }
}
