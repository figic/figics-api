import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PlatformRole } from '../../common/enums.js';
import { RequestUser } from '../../common/types.js';

interface JwtPayload {
  sub?: string;
  userId?: string;
  platformRole?: PlatformRole;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  validate(payload: JwtPayload): RequestUser {
    const userId = payload.userId ?? payload.sub;
    if (!userId) {
      throw new UnauthorizedException();
    }
    return {
      userId,
      platformRole: payload.platformRole ?? null,
    };
  }
}
