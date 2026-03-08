import { User } from "@/modules/users/entities/user.entity";
import { BaseEntity, Column, Entity, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Course } from "./course.entity";


@Entity('course_instructors')
export class CourseInstructor extends BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: "boolean", default: false })
  isOwner: boolean;

  @ManyToOne(() => Course)
  course: Course;

  @ManyToOne(() => User)
  instructor: User;
}
