import { DataSource, Repository } from 'typeorm';

export abstract class BaseTenantService<T> {
  constructor(protected readonly dataSource: DataSource) {}

  protected async getRepository(
    entity: new () => T,
    businessId: string
  ): Promise<Repository<T>> {
    // You can enhance this for schema-per-tenant or RLS
    return this.dataSource.getRepository(entity);
  }
}
