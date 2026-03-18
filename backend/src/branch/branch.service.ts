import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { Branch } from './branch.entity';
import { TenantService } from '../tenant/tenant.service';

@Injectable()
export class BranchService {
  private readonly logger = new Logger(BranchService.name);

  constructor(private tenantService: TenantService) {}

  private async getRepository(businessId: string) {
    const connection = await this.tenantService.getTenantConnection(businessId);
    return connection.getRepository(Branch);
  }

  async create(branchData: Partial<Branch>): Promise<Branch> {
    try {
      // Validate required fields
      if (!branchData.name) throw new BadRequestException('name is required');
      if (!branchData.businessId) throw new BadRequestException('businessId is required');

      const repository = await this.getRepository(branchData.businessId);
      const branch = repository.create(branchData);
      return await repository.save(branch);
    } catch (error: any) {
      this.logger.error('[BranchService.create] Error:', error);
      if (error.status === 400) {
        throw error;
      }
      throw new BadRequestException(error.message || 'Failed to create branch');
    }
  }

  async findAll(businessId: string): Promise<Branch[]> {
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }
    const repository = await this.getRepository(businessId);
    return repository.find({ where: { businessId } });
  }

  async findOne(id: string, businessId: string): Promise<Branch> {
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }
    const repository = await this.getRepository(businessId);
    const branch = await repository.findOne({ where: { id, businessId } });
    if (!branch) {
      throw new BadRequestException('Branch not found in this business.');
    }
    return branch;
  }
}
