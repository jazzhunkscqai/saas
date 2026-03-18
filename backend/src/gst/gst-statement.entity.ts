import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum GstFilingStatus {
  PENDING = 'PENDING',
  FILED = 'FILED',
}

@Entity('gst_statements')
@Index(['businessId', 'month', 'year'], { unique: true })
export class GstStatement {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int' })
  month: number; // 1-12

  @Column({ type: 'int' })
  year: number;

  @Column()
  businessId: string;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
  totalTaxableAmount: number;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
  totalCGST: number;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
  totalSGST: number;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
  totalIGST: number;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
  totalGST: number;

  @Column({ type: 'enum', enum: GstFilingStatus, default: GstFilingStatus.PENDING })
  status: GstFilingStatus;

  @Column({ type: 'date', nullable: true })
  filedDate: Date;

  @Column({ nullable: true })
  filedByUserId: string;

  @Column({ nullable: true })
  acknowledgementNo: string;

  @Column({ nullable: true })
  attachmentUrl: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
