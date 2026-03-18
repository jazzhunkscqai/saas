import { Injectable, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, IsNull, Not } from 'typeorm';
import { ChatMessage } from './chat.entity';
import { User } from '../users/user.entity';
import { UserRole } from '../common/enums';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatMessage)
    private chatRepository: Repository<ChatMessage>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  // Send a message to branch chat (visible to all branch members)
  // MASTER_ADMIN and SUPER_ADMIN cannot use branch chat
  async sendBranchMessage(
    senderId: string,
    branchId: string,
    message: string,
    senderRole: UserRole,
  ): Promise<ChatMessage> {
    // Master Admin and Super Admin cannot send branch messages
    if (senderRole === UserRole.MASTER_ADMIN || senderRole === UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Admin users can only use direct messages');
    }

    const chatMessage = this.chatRepository.create({
      senderId,
      branchId,
      message,
      recipientId: null,
      readBy: [senderId],
    });
    return this.chatRepository.save(chatMessage);
  }

  // Send a direct message to a specific user with role restrictions
  async sendDirectMessage(
    senderId: string,
    recipientId: string,
    branchId: string,
    message: string,
    senderRole: UserRole,
  ): Promise<ChatMessage> {
    // Get sender and recipient info
    const [sender, recipient] = await Promise.all([
      this.userRepository.findOne({ where: { id: senderId } }),
      this.userRepository.findOne({ where: { id: recipientId } }),
    ]);

    if (!recipient) {
      throw new ForbiddenException('Recipient not found');
    }

    // MASTER_ADMIN can only message SUPER_ADMIN
    if (senderRole === UserRole.MASTER_ADMIN && recipient.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Master Admin can only message Super Admin');
    }

    // Non-SUPER_ADMIN trying to message MASTER_ADMIN is forbidden
    if (recipient.role === UserRole.MASTER_ADMIN && senderRole !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only Super Admin can message Master Admin');
    }

    // Branch-level users can only message:
    // 1. Users in the same branch
    // 2. SUPER_ADMIN (for approvals and important communication)
    const branchLevelRoles = [
      UserRole.BRANCH_MANAGER,
      UserRole.COUNSELOR,
      UserRole.ACCOUNTS,
      UserRole.LOGISTICS,
    ];

    if (branchLevelRoles.includes(senderRole)) {
      const recipientIsSuperAdmin = recipient.role === UserRole.SUPER_ADMIN;
      const recipientInSameBranch = recipient.branchId === sender?.branchId;

      if (!recipientIsSuperAdmin && !recipientInSameBranch) {
        throw new ForbiddenException('You can only message members of your branch or Super Admin');
      }
    }

    const chatMessage = this.chatRepository.create({
      senderId,
      recipientId,
      branchId,
      message,
      readBy: [senderId],
    });
    return this.chatRepository.save(chatMessage);
  }

  // Get users that the current user can message
  async getMessagableUsers(userId: string, userRole: UserRole, branchId: string): Promise<User[]> {
    if (userRole === UserRole.MASTER_ADMIN) {
      // Master Admin can only see Super Admins
      return this.userRepository.find({
        where: { role: UserRole.SUPER_ADMIN },
        select: ['id', 'name', 'email', 'role'],
      });
    }

    if (userRole === UserRole.SUPER_ADMIN) {
      // Super Admin can message Master Admin and all branch-level users
      const masterAdmins = await this.userRepository.find({
        where: { role: UserRole.MASTER_ADMIN },
        select: ['id', 'name', 'email', 'role'],
      });
      
      const businessUsers = await this.userRepository
        .createQueryBuilder('user')
        .where('user.id != :userId', { userId })
        .andWhere('user.role NOT IN (:...roles)', { roles: [UserRole.MASTER_ADMIN, UserRole.SUPER_ADMIN] })
        .select(['user.id', 'user.name', 'user.email', 'user.role', 'user.branchId'])
        .getMany();
      
      return [...masterAdmins, ...businessUsers];
    }

    // Branch-level users can message:
    // 1. Users in their same branch (excluding MASTER_ADMIN)
    // 2. SUPER_ADMIN (for approvals and important communication)
    const branchMembers = await this.userRepository
      .createQueryBuilder('user')
      .where('user.branchId = :branchId', { branchId })
      .andWhere('user.id != :userId', { userId })
      .andWhere('user.role NOT IN (:...excludeRoles)', { excludeRoles: [UserRole.MASTER_ADMIN, UserRole.SUPER_ADMIN] })
      .select(['user.id', 'user.name', 'user.email', 'user.role'])
      .getMany();

    // Also include Super Admins for important communication
    const superAdmins = await this.userRepository.find({
      where: { role: UserRole.SUPER_ADMIN },
      select: ['id', 'name', 'email', 'role'],
    });

    return [...branchMembers, ...superAdmins];
  }

  // Get branch chat messages
  async getBranchMessages(branchId: string, limit: number = 50): Promise<ChatMessage[]> {
    return this.chatRepository.find({
      where: {
        branchId,
        recipientId: IsNull(),
      },
      relations: ['sender'],
      order: { createdAt: 'ASC' },
      take: limit,
    });
  }

  // Get direct messages between two users
  async getDirectMessages(
    userId: string,
    otherUserId: string,
    limit: number = 50,
  ): Promise<ChatMessage[]> {
    return this.chatRepository
      .createQueryBuilder('chat')
      .leftJoinAndSelect('chat.sender', 'sender')
      .where(
        '(chat.senderId = :userId AND chat.recipientId = :otherUserId) OR (chat.senderId = :otherUserId AND chat.recipientId = :userId)',
        { userId, otherUserId },
      )
      .orderBy('chat.createdAt', 'ASC')
      .take(limit)
      .getMany();
  }

  // Get all conversations for a user (both branch and direct)
  async getConversations(userId: string, branchId: string): Promise<any[]> {
    // Get users who have sent/received direct messages
    const directChats = await this.chatRepository
      .createQueryBuilder('chat')
      .leftJoinAndSelect('chat.sender', 'sender')
      .leftJoinAndSelect('chat.recipient', 'recipient')
      .where('chat.senderId = :userId OR chat.recipientId = :userId', { userId })
      .andWhere('chat.recipientId IS NOT NULL')
      .orderBy('chat.createdAt', 'DESC')
      .getMany();

    // Group by conversation partner
    const conversationMap = new Map();
    directChats.forEach((chat) => {
      const partnerId = chat.senderId === userId ? chat.recipientId : chat.senderId;
      const partner = chat.senderId === userId ? chat.recipient : chat.sender;
      if (!conversationMap.has(partnerId) && partner) {
        conversationMap.set(partnerId, {
          id: partnerId,
          type: 'direct',
          name: partner.name,
          lastMessage: chat.message,
          lastMessageTime: chat.createdAt,
          unread: !chat.readBy?.includes(userId) && chat.senderId !== userId,
        });
      }
    });

    return Array.from(conversationMap.values());
  }

  // Mark messages as read
  async markAsRead(messageIds: string[], userId: string): Promise<void> {
    const messages = await this.chatRepository.find({
      where: { id: In(messageIds) },
    });

    for (const message of messages) {
      if (!message.readBy) {
        message.readBy = [];
      }
      if (!message.readBy.includes(userId)) {
        message.readBy.push(userId);
      }
    }

    await this.chatRepository.save(messages);
  }

  // Get unread count for a user
  async getUnreadCount(userId: string, branchId: string): Promise<number> {
    const messages = await this.chatRepository
      .createQueryBuilder('chat')
      .where('chat.branchId = :branchId', { branchId })
      .andWhere('chat.senderId != :userId', { userId })
      .andWhere('(chat.recipientId IS NULL OR chat.recipientId = :userId)', { userId })
      .getMany();

    return messages.filter(
      (m) => !m.readBy || !m.readBy.includes(userId),
    ).length;
  }

  // Get messages since a timestamp (for polling)
  async getMessagesSince(
    branchId: string,
    since: Date,
    userId: string,
  ): Promise<ChatMessage[]> {
    return this.chatRepository
      .createQueryBuilder('chat')
      .leftJoinAndSelect('chat.sender', 'sender')
      .where('chat.branchId = :branchId', { branchId })
      .andWhere('chat.createdAt > :since', { since })
      .andWhere('(chat.recipientId IS NULL OR chat.recipientId = :userId OR chat.senderId = :userId)', { userId })
      .orderBy('chat.createdAt', 'ASC')
      .getMany();
  }
}
