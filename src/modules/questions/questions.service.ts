import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Question } from './entities/question.entity';
import { CreateQuestionDto } from './dto/create-question.dto';
import * as ExcelJS from 'exceljs';
import { ELanguage } from '@/common/enums/language.enum';
import { paginate, PaginationOptions } from '../../common/utils/pagination.util';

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
      where: { lesson: { id: lessonId } }
    });
  }

  async findByCourse(
    courseId: string,
    options: { page?: number; limit?: number; cursor?: string; order?: 'ASC' | 'DESC' },
    filters?: { lessonId?: string; type?: string }
  ) {
    const page = options.page ? Math.max(1, Number(options.page)) : 1;
    const limit = options.limit ? Math.max(1, Number(options.limit)) : 10;
    const skip = (page - 1) * limit;

    const queryBuilder = this.questionRepository.createQueryBuilder('question')
      .leftJoinAndSelect('question.lesson', 'lesson')
      .where('question.courseId = :courseId', { courseId });

    if (filters?.lessonId) {
      if (filters.lessonId === 'none') {
        queryBuilder.andWhere('lesson IS NULL');
      } else {
        queryBuilder.andWhere('lesson.id = :lessonId', { lessonId: filters.lessonId });
      }
    }
    if (filters?.type) {
      queryBuilder.andWhere('question.type = :type', { type: filters.type });
    }

    const [data, total] = await queryBuilder
      .orderBy('question.createdAt', options.order || 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      total,
      page,
      limit,
      totalPages,
    };
  }

  async findFinalExamQuestions(courseId: string) {
    return await this.questionRepository.find({
      where: { course: { id: courseId } }
    });
  }

  async update(id: string, updateQuestionDto: Partial<CreateQuestionDto>) {
    const question = await this.questionRepository.findOne({ where: { id } });
    if (!question) {
      throw new BadRequestException('Question not found');
    }

    if (updateQuestionDto.courseId) {
      question.course = { id: updateQuestionDto.courseId } as any;
    }
    if (updateQuestionDto.lessonId !== undefined) {
      question.lesson = updateQuestionDto.lessonId ? ({ id: updateQuestionDto.lessonId } as any) : null;
    }

    Object.assign(question, {
      ...updateQuestionDto,
      courseId: undefined,
      lessonId: undefined,
    });

    return await this.questionRepository.save(question);
  }

  async remove(id: string) {
    const result = await this.questionRepository.delete(id);
    if (result.affected === 0) {
      throw new BadRequestException('Question not found');
    }
    return { success: true };
  }

  async generateTemplate() {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Questions Template');

    worksheet.columns = [
      { header: 'Text', key: 'text', width: 40 },
      { header: 'Type (MCQ/TRUE_FALSE/SHORT_ANSWER)', key: 'type', width: 30 },
      { header: 'Options (Comma separated for MCQ)', key: 'options', width: 40 },
      { header: 'CorrectAnswers (Comma separated)', key: 'correctAnswers', width: 30 },
      { header: 'AllowMultiple (true/false)', key: 'allowMultiple', width: 20 },
      { header: 'Language (EN/FR/AR)', key: 'language', width: 20 },
    ];

    // Add sample row
    worksheet.addRow({
      text: 'What is the capital of France?',
      type: 'MCQ',
      options: 'Paris, London, Berlin, Madrid',
      correctAnswers: 'Paris',
      allowMultiple: false,
      language: 'EN',
    });

    worksheet.addRow({
      text: 'The earth is flat.',
      type: 'TRUE_FALSE',
      options: 'True, False',
      correctAnswers: 'False',
      allowMultiple: false,
      language: 'EN',
    });

    return workbook;
  }
}
