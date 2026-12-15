import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UsersService } from '../users/users.service';
import { ACCESS_TOKEN_TTL_MS } from './jwt.config';

const INVALID_CREDENTIALS = 'Invalid email or password';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto) {
    await this.usersService.create(registerDto);
    return { message: 'User registered. Please verify your email.' };
  }

  async confirmToken(token: string) {
    const user = await this.usersService.validateToken(token);
    const { password: _password, ...publicUser } = user;
    const accessToken = await this.issueAccessToken(user);
    return { user: publicUser, accessToken };
  }

  async login({ email, password }: LoginDto) {
    const user = await this.usersService.findByEmail(email);
    const isPasswordValid =
      !!user && (await bcrypt.compare(password, user.password));
    if (!user || !isPasswordValid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    if (!user.isVerified) {
      throw new UnauthorizedException('Email not verified');
    }
    const accessToken = await this.issueAccessToken(user);
    return {
      user: { id: user.id, email: user.email, role: user.role },
      accessToken,
    };
  }

  private async issueAccessToken(user: User): Promise<string> {
    const token = await this.jwtService.signAsync(
      {
        sub: user.id,
        companyId: user.companyId,
        email: user.email,
        role: user.role,
      },
      { jwtid: randomUUID() },
    );
    const expiresAt = new Date(Date.now() + ACCESS_TOKEN_TTL_MS);
    await this.usersService.saveAccessToken({
      token,
      userId: user.id,
      expiresAt,
    });
    return token;
  }
}
