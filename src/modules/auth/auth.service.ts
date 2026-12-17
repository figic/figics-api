import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcrypt';
import { Model } from 'mongoose';
import { CursorPageQueryDto } from '../../common/dto/cursor-page.dto';
import { PlatformRole } from '../../common/enums';
import { isDuplicateKey } from '../../common/mongo';
import { cursorPaginate, CursorPage } from '../../common/pagination';
import { presentOne } from '../../common/present';
import { AuthResponseDto, LoginDto, SignupDto, UserResponseDto } from './dto/auth.dto';
import { User, UserDocument } from './schemas/user.schema';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    private readonly jwt: JwtService,
  ) {}

  async signup(dto: SignupDto): Promise<AuthResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(dto.password, 12);
    try {
      const user = await this.users.create({
        email,
        name: dto.name.trim(),
        passwordHash,
        platformRole: null,
      });
      return this.issue(user.id, user.email, user.name, user.platformRole);
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('An account with that email already exists');
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.users.findOne({ email }).select('+passwordHash').exec();
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const matches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.issue(user.id, user.email, user.name, user.platformRole);
  }

  async me(userId: string): Promise<UserResponseDto> {
    const user = await this.users.findById(userId).exec();
    if (!user) {
      throw new UnauthorizedException();
    }
    return this.toProfile(user.id, user.email, user.name, user.platformRole);
  }

  async findByEmail(email: string): Promise<UserResponseDto | null> {
    const user = await this.users.findOne({ email: email.trim().toLowerCase() }).exec();
    if (!user) {
      return null;
    }
    return this.toProfile(user.id, user.email, user.name, user.platformRole);
  }

  async findByIds(ids: string[]): Promise<UserResponseDto[]> {
    if (!ids.length) {
      return [];
    }
    const users = await this.users.find({ _id: { $in: ids } }).exec();
    return users.map((user) =>
      this.toProfile(user.id, user.email, user.name, user.platformRole),
    );
  }

  async list(query: CursorPageQueryDto): Promise<CursorPage<Record<string, unknown>>> {
    return cursorPaginate(this.users, {}, query);
  }

  async setPlatformRole(userId: string, platformRole: PlatformRole): Promise<UserResponseDto> {
    const user = await this.users
      .findByIdAndUpdate(userId, { platformRole }, { new: true })
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.toProfile(user.id, user.email, user.name, user.platformRole);
  }

  private issue(
    id: string,
    email: string,
    name: string,
    platformRole: PlatformRole,
  ): AuthResponseDto {
    const user = this.toProfile(id, email, name, platformRole);
    const accessToken = this.jwt.sign({
      sub: user.id,
      userId: user.id,
      platformRole: user.platformRole,
    });
    return { accessToken, user };
  }

  private toProfile(
    id: string,
    email: string,
    name: string,
    platformRole: PlatformRole,
  ): UserResponseDto {
    return { id, email, name, platformRole: platformRole ?? null };
  }

  presentUser(doc: unknown): Record<string, unknown> {
    return presentOne(doc as { _id?: unknown; passwordHash?: unknown });
  }
}
