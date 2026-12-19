import {
  Injectable,
  ConflictException,
  HttpException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role, User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { RegisterDto } from '../auth/dto/register.dto';
import { getWelcomeTemplate } from '../../templates/mail/welcome.template';
import { SecurityUtil } from '../../utils/security/security.util';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';

const VERIFICATION_TTL_MS = 60 * 60 * 1000;

interface SaveTokenInput {
  token: string;
  userId: string;
  expiresAt: Date;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly webUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: EmailService,
    private readonly securityUtil: SecurityUtil,
    private readonly config: ConfigService,
  ) {
    this.webUrl = config.getOrThrow<string>('WEB_URL');
  }

  async create(registerDto: RegisterDto) {
    try {
      await this.securityUtil.validateEmailDomain(registerDto.email);
      await this.assertEmailIsFree(registerDto.email);
      const { user, token } = await this.createUserWithToken(registerDto);
      await this.sendVerificationEmail(user, token);
      return { user, token };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error('Registration failed', (error as Error).stack);
      throw new InternalServerErrorException('Registration failed');
    }
  }

  async saveAccessToken(data: SaveTokenInput): Promise<void> {
    await this.prisma.token.create({ data });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async validateToken(token: string): Promise<User> {
    if (!token) {
      throw new NotFoundException('Token is required');
    }
    const tokenRecord = await this.prisma.token.findUnique({
      where: { token },
      include: { user: true },
    });
    if (!tokenRecord || tokenRecord.expiresAt < new Date()) {
      throw new NotFoundException('Invalid or expired token');
    }
    return this.prisma.user.update({
      where: { id: tokenRecord.userId },
      data: { isVerified: true },
    });
  }

  private async assertEmailIsFree(email: string): Promise<void> {
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });
    if (existingUser) {
      throw new ConflictException('Email already exists');
    }
  }

  private async createUserWithToken(registerDto: RegisterDto) {
    const { email, password, name } = registerDto;
    const hashedPassword = await bcrypt.hash(password, 10);
    const companyName = registerDto.companyName?.trim() || name;
    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.create({ data: { name: companyName } });
      const user = await tx.user.create({
        data: {
          email,
          password: hashedPassword,
          name,
          companyId: company.id,
          // Whoever registers the company is its admin. Never from the input.
          role: Role.ADMIN,
        },
      });
      const tokenRecord = await tx.token.create({
        data: {
          token: this.securityUtil.generateRandomToken(),
          userId: user.id,
          expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
        },
      });
      return { user, token: tokenRecord.token };
    });
  }

  private async sendVerificationEmail(user: User, token: string) {
    const html = getWelcomeTemplate({
      name: user.name,
      token,
      url: `${this.webUrl}/auth/confirm?token=${token}`,
    });
    try {
      await this.mailService.send(user.email, '¡Bienvenido a Polpo!', html);
    } catch {
      await this.handleEmailFailure(user, token);
    }
  }

  private async handleEmailFailure(user: User, token: string): Promise<void> {
    if (this.config.get<string>('NODE_ENV') !== 'production') {
      this.logger.warn(
        `Verification email not sent. Dev code for ${user.email}: ${token}`,
      );
      return;
    }
    await this.deleteRegistration(user);
    throw new ServiceUnavailableException(
      'Could not send the verification email. Please try again later.',
    );
  }

  // Children first: Token -> User -> Company (foreign keys are RESTRICT).
  private async deleteRegistration(user: User): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.token.deleteMany({ where: { userId: user.id } });
      await tx.user.delete({ where: { id: user.id } });
      await tx.company.delete({ where: { id: user.companyId } });
    });
  }
}
