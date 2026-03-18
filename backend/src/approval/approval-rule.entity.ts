import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ApprovalType } from '../common/enums';

@Entity('approval_rules')
export class ApprovalRule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: ApprovalType })
  type: ApprovalType;

  @Column({ type: 'float', nullable: true })
  minAmount: number | null;

  @Column({ default: false })
  multiLevel: boolean;

  @Column({ default: true })
  requireApproval: boolean;

  @Column({ type: 'simple-array', nullable: true })
  approverRoles: string[] | null; // comma-separated roles

  @Column({ nullable: true })
  branchId: string | null;

  @Column()
  businessId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
