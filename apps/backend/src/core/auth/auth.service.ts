// apps/backend/src/core/auth/auth.service.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Repository, MoreThan } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../users/entities/user.entity';
import { Session } from '../auth/entities/session.entity';
import { randomBytes } from 'crypto';

interface TokenPayload {
  sub: string;
  org: string;
  email: string;
  iat: number;
  exp: number;
  iss: string;
  aud: string;
}

@Injectable()
export class AuthService {
  private readonly BCRYPT_SALT_ROUNDS = 12;
  private readonly ACCESS_TOKEN_EXPIRY = 15 * 60; // 15 minutes
  private readonly REFRESH_TOKEN_EXPIRY = 30 * 24 * 60 * 60; // 30 days
  private readonly MAX_LOGIN_ATTEMPTS = 5;
  private readonly LOCKOUT_DURATION = 30 * 60 * 1000; // 30 minutes
  private readonly DUMMY_PASSWORD_HASH = '$2b$12$Qf9hWrJvT0kqBu5fMQywiuMP4V6Nf4fX8f0y5nH.fybq2LnaN2f6q';
  private readonly jwtSecret: string;

  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Session)
    private sessionsRepository: Repository<Session>,
    private jwtService: JwtService,
    private configService: ConfigService
  ) {
    const secret = this.configService.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT_SECRET is required');
    }
    this.jwtSecret = secret;
  }

  /**
   * Login user with email and password
   */
  async login(
    email: string,
    password: string,
    organizationId?: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (!email || !password || email.length > 320 || password.length > 4096) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Find user by email
    const user = await this.usersRepository.findOne({
      where: { email: normalizedEmail },
      relations: ['organizations', 'roles']
    });

    if (!user) {
      // Prevent account enumeration with time-based side channels.
      await bcrypt.compare(password, this.DUMMY_PASSWORD_HASH);
      throw new UnauthorizedException('Invalid email or password');
    }

    // Check if account is locked
    if (user.locked_until && user.locked_until > new Date()) {
      const minutesLeft = Math.ceil(
        (user.locked_until.getTime() - Date.now()) / (60 * 1000)
      );
      throw new UnauthorizedException(
        `Account locked. Try again in ${minutesLeft} minutes`
      );
    }

    // Verify password with bcrypt
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    
    if (!isPasswordValid) {
      // Increment failed attempts
      user.failed_login_attempts = (user.failed_login_attempts || 0) + 1;
      
      if (user.failed_login_attempts >= this.MAX_LOGIN_ATTEMPTS) {
        user.locked_until = new Date(Date.now() + this.LOCKOUT_DURATION);
      }

      await this.usersRepository.save(user);
      throw new UnauthorizedException('Invalid email or password');
    }

    // Check if account is active
    if (user.status !== 'active') {
      throw new UnauthorizedException('Account is inactive');
    }

    // Verify email if required
    if (!user.email_verified) {
      throw new UnauthorizedException(
        'Email not verified. Check your inbox for verification link'
      );
    }

    // Reset failed attempts
    user.failed_login_attempts = 0;
    user.locked_until = null;
    user.last_login_at = new Date();
    user.last_ip_address = ipAddress as any;
    
    await this.usersRepository.save(user);

    // Select organization
    const org = organizationId
      ? user.organizations.find(o => o.id === organizationId)
      : user.organizations[0];

    if (!org) {
      throw new UnauthorizedException('Organization not found');
    }

    // Generate tokens
    const accessToken = this.generateAccessToken(user, org.id);
    const refreshToken = await this.generateRefreshToken(
      user.id,
      org.id,
      ipAddress,
      userAgent
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        avatarUrl: user.avatar_url,
        organizations: user.organizations.map(o => ({
          id: o.id,
          name: o.name,
          slug: o.slug,
          role: 'member' // Get actual role from user_roles
        }))
      },
      accessToken,
      refreshToken,
      expiresIn: this.ACCESS_TOKEN_EXPIRY,
      tokenType: 'Bearer'
    };
  }

  /**
   * Generate JWT access token
   */
  private generateAccessToken(user: User, organizationId: string): string {
    const now = Math.floor(Date.now() / 1000);
    const payload: TokenPayload = {
      sub: user.id,
      org: organizationId,
      email: user.email,
      iat: now,
      exp: now + this.ACCESS_TOKEN_EXPIRY,
      iss: 'saas-platform',
      aud: 'saas-platform-api'
    };

    return this.jwtService.sign(payload, {
      secret: this.jwtSecret,
      algorithm: 'HS256',
      expiresIn: this.ACCESS_TOKEN_EXPIRY
    });
  }

  /**
   * Generate and store refresh token
   */
  private async generateRefreshToken(
    userId: string,
    organizationId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<string> {
    // Generate cryptographically secure token
    const refreshToken = randomBytes(32).toString('hex');
    const hashedToken = await bcrypt.hash(refreshToken, 10);

    // Store in database
    const session = new Session();
    session.user_id = userId;
    session.organization_id = organizationId;
    session.refresh_token_hash = hashedToken;
    session.ip_address = ipAddress as any;
    session.user_agent = userAgent;
    session.expires_at = new Date(Date.now() + this.REFRESH_TOKEN_EXPIRY * 1000);
    session.is_active = true;

    await this.sessionsRepository.save(session);

    return refreshToken;
  }

  /**
   * Refresh access token
   */
  async refreshAccessToken(
    refreshToken: string,
    userId: string,
    organizationId: string
  ): Promise<string> {
    const sessions = await this.sessionsRepository.find({
      where: {
        user_id: userId,
        organization_id: organizationId,
        is_active: true,
        expires_at: MoreThan(new Date())
      }
    });

    if (!sessions.length) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    let session: Session | null = null;
    for (const candidate of sessions) {
      const isMatch = await bcrypt.compare(refreshToken, candidate.refresh_token_hash);
      if (isMatch) {
        session = candidate;
        break;
      }
    }

    if (!session) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Generate new access token
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      relations: ['organizations']
    });

    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('User not found or inactive');
    }

    const hasOrgAccess = user.organizations?.some(org => org.id === organizationId);
    if (!hasOrgAccess) {
      throw new UnauthorizedException('User no longer has access to organization');
    }

    return this.generateAccessToken(user, organizationId);
  }

  /**
   * Logout and invalidate refresh token
   */
  async logout(userId: string, organizationId: string): Promise<void> {
    await this.sessionsRepository.update(
      {
        user_id: userId,
        organization_id: organizationId,
        is_active: true
      },
      { is_active: false }
    );
  }

  /**
   * Hash password for storage
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.BCRYPT_SALT_ROUNDS);
  }
}
