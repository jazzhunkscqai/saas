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

@Entity('material_issues')
@Index(['businessId', 'branchId'])
@Index(['businessId', 'issueNumber'], { unique: true })
export class MaterialIssue {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  materialName: string;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ nullable: true })
  remarks: string;

  @Column()
  issueNumber: string;

  @ManyToOne(() => Student, (student) => student.materialIssues, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student: Student;

  @Index()
  @Column()
  studentId: string;

  @ManyToOne(() => Branch, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'branchId' })
  branch: Branch;

  @Index()
  @Column({ nullable: true })
  branchId: string;

  // Reference to user in master DB
  @Index()
  @Column()
  issuedBy: string;

  @Index()
  @Column()
  businessId: string;

  @CreateDateColumn()
  createdAt: Date;
}
