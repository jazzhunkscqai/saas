import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Student } from '../student/student.entity';
import { Branch } from '../branch/branch.entity';
import { PaymentMode } from '../common/enums';

@Entity('fee_payments')
@Index(['businessId', 'paymentDate'])
@Index(['businessId', 'branchId'])
@Index(['businessId', 'receiptNumber'], { unique: true })
export class FeePayment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Total amount paid (inclusive of GST)
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @Column({ type: 'date' })
  paymentDate: Date;

  @Column({
    type: 'enum',
    enum: PaymentMode,
    default: PaymentMode.CASH,
  })
  paymentMode: PaymentMode;

  @Column({ nullable: true })
  transactionId: string;

  @Column({ nullable: true })
  remarks: string;

  @Column()
  receiptNumber: string;

  @ManyToOne(() => Student, (student) => student.payments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student: Student;

  @Index()
  @Column()
  studentId: string;

  // Branch where payment was collected
  @ManyToOne(() => Branch, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'branchId' })
  branch: Branch;

  @Index()
  @Column({ nullable: true })
  branchId: string;

  // Reference to user in master DB
  @Column()
  collectedBy: string;

  @Index()
  @Column()
  businessId: string;

  // =====================
  // GST FIELDS (India)
  // =====================

  // Taxable amount (before GST)
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  taxableAmount: number;

  // GST rate applied (e.g., 18)
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 18 })
  gstRate: number;

  // CGST amount (for intra-state, half of GST)
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  cgstAmount: number;

  // SGST amount (for intra-state, half of GST)
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  sgstAmount: number;

  // IGST amount (for inter-state, full GST)
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  igstAmount: number;

  // Whether this is an inter-state transaction
  @Column({ default: false })
  isInterState: boolean;

  // Place of supply state code (for records)
  @Column({ nullable: true })
  placeOfSupply: string;

  @CreateDateColumn()
  createdAt: Date;
}
