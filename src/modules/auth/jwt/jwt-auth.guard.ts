import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      // Still identify the caller when they are logged in, but never reject
      try {
        await super.canActivate(context);
      } catch {
        // anonymous
      }
      return true;
    }
    
    try {
      const result = await super.canActivate(context);
      if (!result) console.warn(`JwtAuthGuard: Denied access to ${context.switchToHttp().getRequest().url}`);
      return result as boolean;
    } catch (err) {
      console.error(`JwtAuthGuard: Error for ${context.switchToHttp().getRequest().url}`, err);
      throw err;
    }
  }
}
