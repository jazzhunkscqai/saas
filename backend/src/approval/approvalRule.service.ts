import { Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { TenantService } from '../tenant/tenant.service';
import { ApprovalRule } from './approval-rule.entity';
import { ApprovalType } from '../common/enums';

export interface ApprovalContext {
  amount?: number;
  branchId?: string;
  daysBackdated?: number;
}

@Injectable()
export class ApprovalRuleService {
  constructor(private tenantService: TenantService) {}

  private async repo(businessId: string): Promise<Repository<ApprovalRule>> {
    const ds = await this.tenantService.getTenantConnection(businessId);
    return ds.getRepository(ApprovalRule);
  }

  async upsertDefaultRules(businessId: string): Promise<void> {
    const repo = await this.repo(businessId);
    const defaults: Array<Partial<ApprovalRule>> = [
      {
        type: ApprovalType.REFUND,
        minAmount: 5000,
        requireApproval: true,
        multiLevel: false,
        approverRoles: ['accounts', 'super_admin'],
        businessId,
      },
      {
        type: ApprovalType.FEE_UPDATE,
        minAmount: 0,
        requireApproval: true,
        multiLevel: false,
        approverRoles: ['accounts', 'super_admin'],
        businessId,
      },
      {
        type: ApprovalType.FEE_CORRECTION,
        minAmount: 0,
        requireApproval: true,
        multiLevel: false,
        approverRoles: ['accounts'],
        businessId,
      },
      {
        type: ApprovalType.EXPENSE,
        minAmount: 10000,
        requireApproval: true,
        multiLevel: false,
        approverRoles: ['super_admin'],
        businessId,
      },
    ];

    for (const rule of defaults) {
      const existing = await repo.findOne({ where: { type: rule.type, branchId: null } });
      if (!existing) {
        await repo.save(repo.create(rule));
      }
    }
  }

  async shouldRequireApproval(businessId: string, type: ApprovalType, ctx: ApprovalContext): Promise<{ required: boolean; approverRoles: string[] | null; ruleId?: string }> {
    const repo = await this.repo(businessId);
    const rules = await repo.find({ where: [{ type, branchId: null }, { type, branchId: ctx.branchId ?? null }] });
    if (rules.length === 0) {
      return { required: false, approverRoles: null };
    }

    // Prefer branch-specific rule if present
    const rule = rules.find(r => r.branchId) || rules[0];
    if (!rule.requireApproval) return { required: false, approverRoles: null, ruleId: rule.id };

    if (rule.minAmount !== null && ctx.amount !== undefined && ctx.amount < rule.minAmount) {
      return { required: false, approverRoles: rule.approverRoles, ruleId: rule.id };
    }

    if (type === ApprovalType.FEE_UPDATE || type === ApprovalType.FEE_CORRECTION) {
      return { required: true, approverRoles: rule.approverRoles, ruleId: rule.id };
    }

    if (type === ApprovalType.REFUND) {
      return { required: true, approverRoles: rule.approverRoles, ruleId: rule.id };
    }

    if (type === ApprovalType.EXPENSE) {
      return { required: true, approverRoles: rule.approverRoles, ruleId: rule.id };
    }

    // Backdated payments: use daysBackdated
    if (type === ApprovalType.BACKDATED_PAYMENT && ctx.daysBackdated !== undefined) {
      if (ctx.daysBackdated > 1) {
        return { required: true, approverRoles: rule.approverRoles, ruleId: rule.id };
      }
    }

    return { required: true, approverRoles: rule.approverRoles, ruleId: rule.id };
  }
}
