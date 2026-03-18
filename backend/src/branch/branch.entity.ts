import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { Lead } from '../lead/lead.entity';

@Entity('branches')
@Index(['businessId', 'code'], { unique: true })
export class Branch {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Short code for the branch, e.g., "MUM" for Mumbai. Used in ID generation.
  @Column({ length: 10 })
  code: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  address: string;

  @Column({ nullable: true })
  phone: string;

  @Column({ nullable: true })
  email: string;

  // State code for GST place of supply (e.g., '01' for J&K, '07' for Delhi)
  @Column({ nullable: true })
  stateCode: string;

  // City for display purposes
  @Column({ nullable: true })
  city: string;

  // Pincode
  @Column({ nullable: true })
  pincode: string;

  @Column({ default: true })
  isActive: boolean;

  // Reference to business in master database (no ORM relation for cross-db)
  @Column()
  businessId: string;
  
  @OneToMany(() => Lead, (lead) => lead.branch)
  leads: Lead[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
