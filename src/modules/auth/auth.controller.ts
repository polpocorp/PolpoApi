import {
  Controller,
  Post,
  Body,
  HttpCode,
  NotFoundException,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

// Scoped to auth: most DTOs in other modules have no class-validator
// decorators, so a global whitelist pipe would reject their payloads.
@Controller('auth')
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(201)
  async register(@Body() registerDto: RegisterDto) {
    return await this.authService.register(registerDto);
  }
  @Post('login')
  @HttpCode(200)
  async login(@Body() loginDto: LoginDto) {
    return await this.authService.login(loginDto);
  }

  @Post('confirm')
  @HttpCode(200)
  async confirm(@Body('token') token: string) {
    if (!token) {
      throw new NotFoundException('Token is required');
    }
    return this.authService.confirmToken(token);
  }
}
