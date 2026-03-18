import { DataSource, DataSourceOptions } from 'typeorm';
import * as dotenv from 'dotenv';

// Import only master-database entities
import { User } from '../users/user.entity';
import { Business } from '../business/business.entity';
import { ChatMessage } from '../chat/chat.entity';
import { WhatsAppSession } from '../whatsapp/entities/whatsapp-session.entity';
import { WhatsAppMessageLog } from '../whatsapp/entities/whatsapp-message-log.entity';
import { WhatsAppTemplate } from '../whatsapp/entities/whatsapp-template.entity';
import { Subscription } from '../billing/subscription.entity';
import { Invoice } from '../billing/invoice.entity';
import { UsageLog } from '../billing/usage-log.entity';

dotenv.config();

// Master database entities only
// Tenant-specific entities (Branch, Student, Fee, Approval, Expense, Material, Notification)
// are managed by TenantService in separate tenant databases
const masterEntities = [
  User,
  Business,
  ChatMessage, // Chat stays in master for cross-tenant communication (tickets)
  WhatsAppSession, // WhatsApp sessions per business
  WhatsAppMessageLog, // Message logs
  WhatsAppTemplate, // Message templates
  Subscription,
  Invoice,
  UsageLog,
];

export const typeOrmConfig: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 5432,
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_DATABASE || 'coaching_saas',
  entities: masterEntities,
  migrations: [__dirname + '/../database/migrations/*{.ts,.js}'],
  synchronize: process.env.NODE_ENV === 'development',
  logging: process.env.NODE_ENV === 'development',
};

export default new DataSource(typeOrmConfig);
