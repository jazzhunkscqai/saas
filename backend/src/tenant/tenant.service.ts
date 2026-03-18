import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { DataSource, DataSourceOptions } from 'typeorm';
import { tenantOrmConfig } from '../config/tenant-orm.config';

// Tenant-specific entities ONLY
import { Branch } from '../branch/branch.entity';
import { Student } from '../student/student.entity';
import { FeePayment } from '../fee/fee-payment.entity';
import { Installment } from '../fee/installment.entity';
import { Approval } from '../approval/approval.entity';
import { ApprovalRule } from '../approval/approval-rule.entity';
import { Expense } from '../expense/expense.entity';
import { MaterialIssue } from '../material/material-issue.entity';
import { Notification } from '../notification/notification.entity';
import { Lead, LeadFollowUp } from '../lead/lead.entity';
import { GstStatement } from '../gst/gst-statement.entity';

@Injectable()
export class TenantService implements OnModuleDestroy {
  private readonly logger = new Logger(TenantService.name);
  private tenantConnections: Map<string, DataSource> = new Map();

  // Entities that belong in tenant databases.
  // Master entities (User, Business, etc.) are now correctly excluded.
  private readonly tenantEntities = [
    Branch,
    Student,
    FeePayment,
    Installment,
    Approval,
    ApprovalRule,
    Expense,
    MaterialIssue,
    Notification,
    Lead,
    LeadFollowUp,
    GstStatement,
  ];

  async onModuleDestroy() {
    // Close all tenant connections on shutdown
    for (const [tenantId, connection] of this.tenantConnections) {
      if (connection.isInitialized) {
        await connection.destroy();
        this.logger.log(`Closed connection for tenant: ${tenantId}`);
      }
    }
  }

  /**
   * Get the tenant database name for a business
   */
  getTenantDatabaseName(businessId: string): string {
    if (!businessId) {
      throw new Error('businessId is required for tenant database operations');
    }
    // Clean the businessId to make it a valid database name
    const cleanId = businessId.replace(/-/g, '_');
    return `tenant_${cleanId}`;
  }

  /**
   * Create a new database for a tenant
   */
  async createTenantDatabase(businessId: string): Promise<void> {
    const dbName = this.getTenantDatabaseName(businessId);
    this.logger.log(`Creating tenant database: ${dbName}`);

    // Connect to postgres (default db) to create new database
    const adminConfig: DataSourceOptions = {
      ...tenantOrmConfig,
      database: 'postgres', // Connect to default postgres db to run admin queries
    } as DataSourceOptions;

    const adminConnection = new DataSource(adminConfig);
    await adminConnection.initialize();

    try {
      // Check if database already exists
      const result = await adminConnection.query(
        `SELECT 1 FROM pg_database WHERE datname = $1`,
        [dbName],
      );

      if (result.length === 0) {
        // Create the database
        await adminConnection.query(`CREATE DATABASE "${dbName}"`);
        this.logger.log(`Created database: ${dbName}`);
      } else {
        this.logger.log(`Database ${dbName} already exists`);
      }
    } finally {
      await adminConnection.destroy();
    }

    // Initialize the tenant database schema
    await this.initializeTenantSchema(businessId);
  }

  /**
   * Initialize schema for a tenant database
   */
  private async initializeTenantSchema(businessId: string): Promise<void> {
    const connection = await this.getTenantConnection(businessId);
    
    // Synchronize schema (create tables)
    await connection.synchronize();
    this.logger.log(`Initialized schema for tenant: ${businessId}`);
  }

  /**
   * Get or create a connection for a specific tenant
   */
  async getTenantConnection(businessId: string): Promise<DataSource> {
    // Check if connection already exists
    if (this.tenantConnections.has(businessId)) {
      const existingConnection = this.tenantConnections.get(businessId);
      if (existingConnection.isInitialized) {
        return existingConnection;
      }
    }

    const dbName = this.getTenantDatabaseName(businessId);
    this.logger.log(`Creating connection for tenant database: ${dbName}`);

    const tenantConfig: DataSourceOptions = {
      ...tenantOrmConfig,
      database: dbName,
      entities: this.tenantEntities,
    } as DataSourceOptions;

    const connection = new DataSource(tenantConfig);
    await connection.initialize();

    this.tenantConnections.set(businessId, connection);
    this.logger.log(`Connected to tenant database: ${dbName}`);

    return connection;
  }

  /**
   * Delete a tenant database (use with caution!)
   */
  async deleteTenantDatabase(businessId: string): Promise<void> {
    const dbName = this.getTenantDatabaseName(businessId);
    this.logger.warn(`Deleting tenant database: ${dbName}`);

    // Close existing connection if any
    if (this.tenantConnections.has(businessId)) {
      const connection = this.tenantConnections.get(businessId);
      if (connection.isInitialized) {
        await connection.destroy();
      }
      this.tenantConnections.delete(businessId);
    }

    // Connect to postgres to drop the database
    const adminConfig: DataSourceOptions = {
      ...tenantOrmConfig,
      database: 'postgres',
    } as DataSourceOptions;

    const adminConnection = new DataSource(adminConfig);
    await adminConnection.initialize();

    try {
      // Terminate all connections to the database
      await adminConnection.query(
        `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
        [dbName],
      );

      // Drop the database
      await adminConnection.query(`DROP DATABASE IF EXISTS "${dbName}"`);
      this.logger.log(`Deleted database: ${dbName}`);
    } finally {
      await adminConnection.destroy();
    }
  }

  /**
   * Check if a tenant database exists
   */
  async tenantDatabaseExists(businessId: string): Promise<boolean> {
    const dbName = this.getTenantDatabaseName(businessId);

    const adminConfig: DataSourceOptions = {
      ...tenantOrmConfig,
      database: 'postgres',
    } as DataSourceOptions;

    const adminConnection = new DataSource(adminConfig);
    await adminConnection.initialize();

    try {
      const result = await adminConnection.query(
        `SELECT 1 FROM pg_database WHERE datname = $1`,
        [dbName],
      );
      return result.length > 0;
    } finally {
      await adminConnection.destroy();
    }
  }
}
