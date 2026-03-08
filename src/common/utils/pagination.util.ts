import { SelectQueryBuilder, ObjectLiteral } from 'typeorm';

export interface PaginationOptions {
  limit: number;
  cursor?: string;
  order?: 'ASC' | 'DESC';
}

export interface PaginatedResult<T> {
  data: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export async function paginate<T extends ObjectLiteral>(
  queryBuilder: SelectQueryBuilder<T>,
  options: PaginationOptions,
): Promise<PaginatedResult<T>> {
  const {
    limit = 10,
    cursor,
    order = 'DESC'
  } = options;

  const alias = queryBuilder.alias;

  if (cursor) {
    const decodedCursor = Buffer.from(cursor, 'base64').toString('ascii');
    const [createdAt, id] = decodedCursor.split('|');

    // Multi-column cursor: (createdAt, id) < (cursorCreatedAt, cursorId)
    // Formula: (createdAt < cursorCreatedAt) OR (createdAt = cursorCreatedAt AND id < cursorId)
    const subOperator = order === 'DESC' ? '<' : '>';

    queryBuilder.andWhere(
      `(${alias}.createdAt ${subOperator} :createdAt OR (${alias}.createdAt = :createdAt AND ${alias}.id ${subOperator} :id))`,
      { createdAt, id }
    );
  }

  queryBuilder.addOrderBy(`${alias}.createdAt`, order);
  queryBuilder.addOrderBy(`${alias}.id`, order);
  queryBuilder.take(limit + 1);

  const data = await queryBuilder.getMany();
  const hasMore = data.length > limit;

  if (hasMore) {
    data.pop();
  }

  let nextCursor: string | null = null;
  if (hasMore && data.length > 0) {
    const lastItem = data[data.length - 1] as any;
    const rawCursor = `${lastItem.createdAt.toISOString()}|${lastItem.id}`;
    nextCursor = Buffer.from(rawCursor).toString('base64');
  }

  return {
    data,
    nextCursor,
    hasMore,
  };
}
