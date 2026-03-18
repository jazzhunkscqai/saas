import { Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { BusinessService } from '../business/business.service';
import { User } from '../users/user.entity';
import { UserRole } from '../common/enums';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private businessService: BusinessService,
    private jwtService: JwtService,
  ) {}

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.usersService.findByEmail(email);
    if (user && (await bcrypt.compare(password, user.password))) {
      const { password, ...result } = user;
      return result;
    }
    return null;
  }

  async login(user: User) {
    let limitedAccess = false;
    
    // Check business validity for non-master-admin users
    if (user.role !== UserRole.MASTER_ADMIN && user.businessId) {
      const isExpired = await this.businessService.isValidityExpired(user.businessId);
      const billingLocked = await this.businessService.isBillingLocked(user.businessId);
      if (isExpired) {
        // Super Admin can still login but with limited access (chat only)
        if (user.role === UserRole.SUPER_ADMIN) {
          limitedAccess = true;
        } else {
          // Other users cannot login at all
          throw new ForbiddenException(
            'Your subscription has expired. Please contact the administrator to renew your access.'
          );
        }
      }

      if (billingLocked) {
        if (user.role === UserRole.SUPER_ADMIN) {
          limitedAccess = true;
        } else {
          throw new ForbiddenException(
            'Billing issue detected. Please contact the administrator to restore access.'
          );
        }
      }
    }

    const payload = {
      email: user.email,
      sub: user.id,
      role: user.role,
      businessId: user.businessId,
      branchId: user.branchId,
      limitedAccess,
    };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        businessId: user.businessId,
        branchId: user.branchId,
      },
      limitedAccess,
    };
  }

  async validateToken(token: string) {
    try {
      return this.jwtService.verify(token);
    } catch (error) {
      throw new UnauthorizedException('Invalid token');
    }
  }
}
