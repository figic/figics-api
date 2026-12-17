import { Schema } from 'mongoose';

export function enforceTenantScope(
  schema: Schema,
  extraIndexes: Array<Record<string, 1 | -1>> = [],
): void {
  const orgId = schema.path('orgId');
  const projectId = schema.path('projectId');
  if (!orgId?.isRequired || !projectId?.isRequired) {
    throw new Error(
      `Collection "${String(schema.get('collection') ?? 'unknown')}" must require orgId and projectId`,
    );
  }

  schema.index({ orgId: 1, projectId: 1, createdAt: -1 });
  for (const index of extraIndexes) {
    const keys = Object.keys(index);
    if (keys[0] !== 'orgId' || keys[1] !== 'projectId') {
      throw new Error(
        `Tenant index on "${String(schema.get('collection'))}" must start with orgId and projectId`,
      );
    }
    schema.index(index);
  }
}

export function immutablePlugin(schema: Schema): void {
  const block = () => {
    throw new Error('platform_audit_logs are immutable');
  };
  schema.pre('updateOne', block);
  schema.pre('updateMany', block);
  schema.pre('findOneAndUpdate', block);
  schema.pre('replaceOne', block);
  schema.pre('deleteOne', block);
  schema.pre('deleteMany', block);
  schema.pre('findOneAndDelete', block);
}
