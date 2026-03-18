import { DataSourceOptions } from 'typeorm';

// This file exports the BASE configuration for tenant databases.
// The actual 'database' name will be set dynamically by the TenantService.

export const tenantOrmConfig: Partial<DataSourceOptions> = {
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 5432,
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  synchronize: process.env.NODE_ENV === 'development',
  logging: process.env.NODE_ENV === 'development',
};
