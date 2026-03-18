import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';
import { ApprovalStatus } from '../common/enums';

@Entity('expenses')
export class Expense {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  category: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @Column({ nullable: true })
  description: string;

  @Column({ type: 'date' })
  expenseDate: Date;

  @Column({ nullable: true })
  billNumber: string;

  @Column({ nullable: true })
  vendorName: string;

  @Column()
  branchId: string;

  // Reference to user in master DB
  @Column()
  recordedBy: string;

  @Column({ type: 'enum', enum: ApprovalStatus, default: ApprovalStatus.PENDING })
  approvalStatus: ApprovalStatus;

  // Reference to user in master DB
  @Column({ nullable: true })
  approvedBy: string;

  @Column()
  businessId: string;

  @Column({ nullable: true })
  approvalRemark: string;

  @CreateDateColumn()
  createdAt: Date;
}
