import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

@Entity('chat_messages')
export class ChatMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('text')
  message: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'senderId' })
  sender: User;

  @Column()
  senderId: string;

  // Branch ID for branch-level chat (stored as reference, no ORM relation)
  @Column({ nullable: true })
  branchId: string;

  // Business ID for scoping messages
  @Column({ nullable: true })
  businessId: string;

  // For direct messages (null means it's a branch-wide message)
  @ManyToOne(() => User, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'recipientId' })
  recipient: User;

  @Column({ nullable: true })
  recipientId: string;

  @Column({ default: false })
  isRead: boolean;

  @Column({ type: 'simple-array', nullable: true })
  readBy: string[];

  @CreateDateColumn()
  createdAt: Date;
}
