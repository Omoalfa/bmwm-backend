import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';

describe('Student Journey (e2e)', () => {
  jest.setTimeout(60000);
  let app: INestApplication;
  let authToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('/auth/register (POST) - should register a new student', () => {
    return request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: `student-${Date.now()}@example.com`,
        password: 'Password123!',
        fullName: 'Test Student',
        dateOfBirth: '1990-01-01',
        gender: 'MALE',
      })
      .expect(201)
      .then(res => {
        expect(res.body).toHaveProperty('accessToken');
        authToken = res.body.accessToken;
      });
  });

  it('/courses (GET) - should list published courses', () => {
    return request(app.getHttpServer())
      .get('/courses/public')
      .expect(200)
      .expect(res => {
        expect(Array.isArray(res.body.data)).toBe(true);
      });
  });

  // Example of a failing test case due to unauthorized access
  it('/analytics/student (GET) - should fail without auth', () => {
    return request(app.getHttpServer())
      .get('/analytics/student')
      .expect(401);
  });

  it('/analytics/student (GET) - should succeed with auth', () => {
    return request(app.getHttpServer())
      .get('/analytics/student')
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200)
      .expect(res => {
        expect(res.body).toHaveProperty('enrolledCourses');
        expect(res.body).toHaveProperty('coursesCompleted');
        expect(res.body).toHaveProperty('lessonsCompleted');
        expect(res.body).toHaveProperty('certificatesEarned');
      });
  });
});
