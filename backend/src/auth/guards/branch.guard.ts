import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../common/enums';

/**
 * BranchGuard ensures that branch-level users can only access their own branch data.
 * Super Admin (SUPER_ADMIN) and Master Admin (MASTER_ADMIN) can access all branches.
 * Branch-level users (BRANCH_MANAGER, COUNSELOR, ACCOUNTS, LOGISTICS) can only access their assigned branch.
 */
@Injectable()
export class BranchGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    // Master Admin and Super Admin can access all branches
    if (user.role === UserRole.MASTER_ADMIN || user.role === UserRole.SUPER_ADMIN) {
      return true;
    }

    // Branch-level users must have a branchId assigned
    if (!user.branchId) {
      throw new ForbiddenException('User is not assigned to any branch');
    }

    // Check if request has a branchId parameter that differs from user's branch
    const requestBranchId = request.params?.branchId || request.query?.branchId || request.body?.branchId;
    
    if (requestBranchId && requestBranchId !== user.branchId) {
      throw new ForbiddenException('Access denied: You can only access your own branch data');
    }

    return true;
  }
}

/**
 * Helper function to get effective branchId based on user role
 * Super Admin sees all branches (returns null)
 * Branch-level users see only their branch (returns their branchId)
 */
export function getEffectiveBranchId(user: any): string | null {
  if (user.role === UserRole.MASTER_ADMIN || user.role === UserRole.SUPER_ADMIN) {
    return null; // Can see all branches
  }
  return user.branchId; // Must filter by their branch
}

/**
 * Helper function to check if user can access a specific branch
 */
export function canAccessBranch(user: any, targetBranchId: string): boolean {
  if (user.role === UserRole.MASTER_ADMIN || user.role === UserRole.SUPER_ADMIN) {
    return true;
  }
  return user.branchId === targetBranchId;
}
