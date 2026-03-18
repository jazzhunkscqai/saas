import { Injectable, ForbiddenException } from '@nestjs/common';
import { Repository, Between, Like } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MaterialIssue } from './material-issue.entity';
import { Student } from '../student/student.entity';
import { TenantService } from '../tenant/tenant.service';
import { FeeService } from '../fee/fee.service';

@Injectable()
export class MaterialService {
  constructor(
    private tenantService: TenantService,
    private eventEmitter: EventEmitter2,
    private feeService: FeeService,
  ) {}

  private async getRepositories(businessId: string) {
    const dataSource = await this.tenantService.getTenantConnection(businessId);
    return {
      materialIssueRepository: dataSource.getRepository(MaterialIssue),
      studentRepository: dataSource.getRepository(Student),
    };
  }

  async issueMaterial(businessId: string, issueData: Partial<MaterialIssue>): Promise<MaterialIssue> {
    const { materialIssueRepository, studentRepository } = await this.getRepositories(businessId);

    // Securely validate the student exists in this business
    const student = await studentRepository.findOne({ where: { id: issueData.studentId, businessId } });
    if (!student) {
      throw new Error(`Student with ID ${issueData.studentId} not found in this business.`);
    }

    // Enforce business rule: must have paid at least 10,000
    if (Number(student.paidAmount) < 10000) {
      throw new ForbiddenException(`Cannot issue materials. Student has only paid ${student.paidAmount}. A minimum payment of 10,000 is required.`);
    }

    // Prevent duplicate issuance for same item
    const duplicate = await materialIssueRepository.findOne({
      where: {
        studentId: issueData.studentId,
        materialName: issueData.materialName,
        businessId,
      },
    });
    if (duplicate) {
      throw new ForbiddenException('This material has already been issued to this student.');
    }

    // If the issueData doesn't have a branchId, inherit it from the student
    if (!issueData.branchId) {
      issueData.branchId = student.branchId;
    }
    
    // Generate issue number, scoped to the business
    const count = await materialIssueRepository.count({ where: { businessId } });
    issueData.issueNumber = `MAT${String(count + 1).padStart(6, '0')}`;
    issueData.businessId = businessId;

    const issue = materialIssueRepository.create(issueData);
    const savedIssue = await materialIssueRepository.save(issue);

    // Emit WhatsApp event for material issued
    this.eventEmitter.emit('material.issued', {
      businessId,
      branchId: student.branchId,
      studentId: student.id,
      studentName: student.name,
      studentPhone: student.phone,
      materialList: issueData.materialName,
      collectionPoint: 'Institute Office',
      instituteName: 'Our Institute',
    });

    return savedIssue;
  }

  async findAll(businessId: string, branchId?: string, studentId?: string, search?: string): Promise<MaterialIssue[]> {
    const { materialIssueRepository } = await this.getRepositories(businessId);
    
    const queryBuilder = materialIssueRepository
      .createQueryBuilder('material')
      .leftJoinAndSelect('material.student', 'student')
      .where('material.businessId = :businessId', { businessId })
      .orderBy('material.createdAt', 'DESC');

    if (branchId) {
      queryBuilder.andWhere('material.branchId = :branchId', { branchId });
    }

    if (studentId) {
      queryBuilder.andWhere('material.studentId = :studentId', { studentId });
    }

    if (search) {
      queryBuilder.andWhere(
        '(material.materialName ILIKE :search OR material.issueNumber ILIKE :search OR student.name ILIKE :search)',
        { search: `%${search}%` }
      );
    }

    return queryBuilder.getMany();
  }

  async findOne(businessId: string, id: string, branchId?: string): Promise<MaterialIssue> {
    const { materialIssueRepository } = await this.getRepositories(businessId);
    const whereClause: any = { id, businessId };
    if (branchId) {
      whereClause.branchId = branchId;
    }
    const issue = await materialIssueRepository.findOne({
      where: whereClause,
      relations: ['student'],
    });
    if (!issue) {
      throw new Error('Material issue record not found or you do not have permission to access it.');
    }
    return issue;
  }

  async getStats(businessId: string, branchId?: string) {
    const { materialIssueRepository } = await this.getRepositories(businessId);
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    // Build base query, anchored by businessId
    const baseQuery = materialIssueRepository
      .createQueryBuilder('material')
      .where('material.businessId = :businessId', { businessId });

    if (branchId) {
      baseQuery.andWhere('material.branchId = :branchId', { branchId });
    }

    // Total issues count
    const totalIssues = await baseQuery.clone().getCount();

    // Total quantity issued
    const totalQuantityResult = await baseQuery.clone()
      .select('SUM(material.quantity)', 'total')
      .getRawOne();
    const totalQuantity = parseInt(totalQuantityResult?.total || '0', 10);

    // Today's issues
    const todayIssues = await baseQuery.clone()
      .andWhere('material.createdAt >= :today', { today })
      .andWhere('material.createdAt < :tomorrow', { tomorrow })
      .getCount();

    // Today's quantity
    const todayQuantityResult = await baseQuery.clone()
      .andWhere('material.createdAt >= :today', { today })
      .andWhere('material.createdAt < :tomorrow', { tomorrow })
      .select('SUM(material.quantity)', 'total')
      .getRawOne();
    const todayQuantity = parseInt(todayQuantityResult?.total || '0', 10);

    // Monthly issues
    const monthlyIssues = await baseQuery.clone()
      .andWhere('material.createdAt >= :firstDay', { firstDay: firstDayOfMonth })
      .andWhere('material.createdAt <= :lastDay', { lastDay: lastDayOfMonth })
      .getCount();

    // Monthly quantity
    const monthlyQuantityResult = await baseQuery.clone()
      .andWhere('material.createdAt >= :firstDay', { firstDay: firstDayOfMonth })
      .andWhere('material.createdAt <= :lastDay', { lastDay: lastDayOfMonth })
      .select('SUM(material.quantity)', 'total')
      .getRawOne();
    const monthlyQuantity = parseInt(monthlyQuantityResult?.total || '0', 10);

    // Top materials by quantity
    const topMaterialsQuery = materialIssueRepository
      .createQueryBuilder('material')
      .select('material.materialName', 'name')
      .addSelect('SUM(material.quantity)', 'quantity')
      .addSelect('COUNT(*)', 'issueCount')
      .where('material.businessId = :businessId', { businessId });
      
    if (branchId) {
      topMaterialsQuery.andWhere('material.branchId = :branchId', { branchId });
    }

    const topMaterials = await topMaterialsQuery
      .groupBy('material.materialName')
      .orderBy('quantity', 'DESC')
      .limit(5)
      .getRawMany();

    return {
      totalIssues,
      totalQuantity,
      todayIssues,
      todayQuantity,
      monthlyIssues,
      monthlyQuantity,
      topMaterials,
    };
  }

  async getRecentIssues(businessId: string, branchId?: string, limit: number = 10): Promise<MaterialIssue[]> {
    const { materialIssueRepository } = await this.getRepositories(businessId);
    
    const queryBuilder = materialIssueRepository
      .createQueryBuilder('material')
      .leftJoinAndSelect('material.student', 'student')
      .where('material.businessId = :businessId', { businessId })
      .orderBy('material.createdAt', 'DESC')
      .take(limit);

    if (branchId) {
      queryBuilder.andWhere('material.branchId = :branchId', { branchId });
    }

    return queryBuilder.getMany();
  }
}
