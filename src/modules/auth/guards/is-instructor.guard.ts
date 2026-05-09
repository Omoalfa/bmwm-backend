import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { RoleName } from '../../users/entities/role.entity';
import { InstructorStatus } from '../../users/entities/instructor-profile.entity';

@Injectable()
export class IsInstructorGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest();

    if (!user) {
      return false;
    }

    const hasInstructorRole = user.roles?.some((role: any) => 
      typeof role === 'string' ? role === RoleName.INSTRUCTOR : role.name === RoleName.INSTRUCTOR
    );
    if (!hasInstructorRole) {
      throw new ForbiddenException('User is not an instructor');
    }

    const instructorProfile = user.instructorProfile;
    if (!instructorProfile || instructorProfile.status !== InstructorStatus.APPROVED) {
      throw new ForbiddenException('Instructor profile is not approved');
    }

    return true;
  }
}
