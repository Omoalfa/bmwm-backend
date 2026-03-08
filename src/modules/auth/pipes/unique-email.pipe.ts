import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { UsersService } from '../../users/users.service';

@Injectable()
export class UniqueEmailPipe implements PipeTransform {
  constructor(private usersService: UsersService) {}

  async transform(value: any) {
    if (!value.email) throw new BadRequestException('Email is required');

    const userExists = await this.usersService.findByEmail(value.email);
    if (userExists) throw new BadRequestException('Email already in use');

    return value;
  }
}
