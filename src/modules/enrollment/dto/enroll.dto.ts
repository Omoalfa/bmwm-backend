import { ApiProperty } from "@nestjs/swagger";
import { IsString, IsUUID } from "class-validator";


export class EnrollDto {
  @ApiProperty()
  @IsString()
  @IsUUID()
  courseId: string;
}
