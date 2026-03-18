import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { LeadStatus } from '../common/enums';
import { Branch } from '../branch/branch.entity';

export enum LeadSource {
  WALK_IN = 'walk_in',
  PHONE_CALL = 'phone_call',
  REFERRAL = 'referral',
  WEBSITE = 'website',
  SOCIAL_MEDIA = 'social_media',
  ADVERTISEMENT = 'advertisement',
  OTHER = 'other',
}

@Entity('leads')
@Index(['businessId', 'branchId', 'status'])
@Index(['businessId', 'counselorId'])
export class Lead {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  parentName: string;

  @Column()
  phone: string;

  @Column({ nullable: true })
  email: string;

  @Column({ nullable: true })
  address: string;

  @Column({ nullable: true })
  gender: string;

  @Column({ type: 'date', nullable: true })
  dob: Date;

  @Column({ nullable: true })
  class: string;

  @Column({ nullable: true })
  school: string;

  @Column({ nullable: true })
  board: string;

  @Column({ nullable: true })
  interestedCourse: string;

  @Column({
    type: 'enum',
    enum: LeadSource,
    default: LeadSource.WALK_IN,
  })
  source: LeadSource;

  @Column({
    type: 'enum',
    enum: LeadStatus,
    default: LeadStatus.NEW,
  })
  status: LeadStatus;

  @Column({ type: 'date', nullable: true })
  nextFollowUpDate: Date;

  @Column({ type: 'time', nullable: true })
  nextFollowUpTime: string;

  @Column({ nullable: true })
  initialRemarks: string;

  // Relation to Branch (in the same tenant DB)
  @ManyToOne(() => Branch, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'branchId' })
  branch: Branch;
  
  @Index()
  @Column()
  branchId: string;

  // Reference to counselor (user in master DB - just store ID)
  @Index()
  @Column()
  counselorId: string;

  // Counselor name for display
  @Column({ nullable: true })
  counselorName: string;

  // Reference to business (for queries, stored in master DB)
  @Index()
  @Column()
  businessId: string;

  // If converted, store the student ID
  @Column({ nullable: true })
  convertedStudentId: string;

  @Column({ type: 'timestamp', nullable: true })
  convertedAt: Date;

  @OneToMany(() => LeadFollowUp, (followUp) => followUp.lead, { cascade: true })
  followUps: LeadFollowUp[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

@Entity('lead_follow_ups')
export class LeadFollowUp {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  leadId: string;

  @Column('text')
  remarks: string;

  @Column({
    type: 'enum',
    enum: LeadStatus,
  })
  status: LeadStatus;

  @Column({ type: 'date', nullable: true })
  nextFollowUpDate: Date;

  @Column({ type: 'time', nullable: true })
  nextFollowUpTime: string;

  // Who added this follow-up
  @Column()
  addedById: string;

  @Column({ nullable: true })
  addedByName: string;

  @ManyToOne(() => Lead, (lead) => lead.followUps, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'leadId' })
  lead: Lead;

  @CreateDateColumn()
  createdAt: Date;
}
