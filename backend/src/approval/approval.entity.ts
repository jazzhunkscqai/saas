import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { ApprovalStatus, ApprovalType } from '../common/enums';

@Entity('approvals')
export class Approval {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'enum',
    enum: ApprovalType,
  })
  type: ApprovalType;

  @Exclude()
  @Column({ type: 'jsonb' })
  requestData: any;

  @Exclude()
  @Column({ nullable: true })
  reason: string;

  @Column({
    type: 'enum',
    enum: ApprovalStatus,
    default: ApprovalStatus.PENDING,
  })
  status: ApprovalStatus;

  @Column({ nullable: true })
  rejectionReason: string;

  // Reference to user in master DB
  @Column()
  requestedBy: string;

  // Reference to user in master DB
  @Column({ nullable: true })
  approvedBy: string;

  @Column({ nullable: true })
  branchId: string;

  @Column()
  businessId: string;

  @Column()
  entityId: string;

  @Column()
  entityType: string;

  @Column({ type: 'jsonb', nullable: true })
  context: any;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
