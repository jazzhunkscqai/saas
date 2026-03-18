import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  ManyToOne,
  OneToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { FeePayment } from '../fee/fee-payment.entity';
import { Installment } from '../fee/installment.entity';
import { MaterialIssue } from '../material/material-issue.entity';
import { LeadStatus } from '../common/enums';
import { Branch } from '../branch/branch.entity';
import { Lead } from '../lead/lead.entity';

@Entity('students')
@Index(['businessId', 'branchId'])
export class Student {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  parentName: string;

  @Column()
  phone: string;

  @Column({ nullable: true })
  email?: string;

  @Column({ nullable: true })
  address?: string;

  @Column({ nullable: true })
  gender?: string;

  @Column({ type: 'date', nullable: true })
  dob?: Date;

  @Column({ nullable: true })
  class: string;
  
  @Column({ nullable: true })
  school?: string;

  @Column({ nullable: true })
  board?: string;

  @Column()
  course: string;

  @Column('decimal')
  totalFee: number;

  @Column('decimal', { default: 0 })
  paidAmount: number;
  
  @Column('decimal', { default: 0, nullable: true })
  discount?: number;

  @Column({ type: 'date', nullable: true })
  enrollmentDate?: Date;

  @Column({ nullable: true })
  enrollmentId?: string;

  @Column({ type: 'enum', enum: LeadStatus, nullable: true })
  leadStatus: LeadStatus;

  @Column({ nullable: true })
  revertReason?: string;

  @Column({ type: 'timestamp', nullable: true })
  convertedAt?: Date;

  @ManyToOne(() => Branch, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'branchId' })
  branch: Branch;

  @Index()
  @Column()
  branchId: string;

  @Index()
  @Column()
  businessId: string;

  @Index()
  @Column()
  counselorId: string;

  @OneToOne(() => Lead)
  @JoinColumn({ name: 'leadId' })
  lead: Lead;

  @Index()
  @Column({ nullable: true })
  leadId?: string;

  @OneToMany(() => FeePayment, payment => payment.student, { cascade: true })
  payments: FeePayment[];

  @OneToMany(() => Installment, installment => installment.student, { cascade: true })
  installments: Installment[];

  @OneToMany(() => MaterialIssue, issue => issue.student, { cascade: true })
  materialIssues: MaterialIssue[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
