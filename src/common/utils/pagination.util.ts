import { SelectQueryBuilder, ObjectLiteral } from 'typeorm';

export interface PaginationOptions {
  limit: number;
  cursor?: string;
  order?: 'ASC' | 'DESC';
  sortBy?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    limit: number;
    nextCursor: string | null;
    hasMore: boolean;
  };
}

export async function paginate<T extends ObjectLiteral>(
  queryBuilder: SelectQueryBuilder<T>,
  options: PaginationOptions,
): Promise<PaginatedResult<T>> {
  const {
    limit = 10,
    cursor,
    order = 'DESC',
    sortBy = 'createdAt'
  } = options;

  const alias = queryBuilder.alias;
  const sortByAlias = sortBy.includes('.') ? sortBy : `${alias}.${sortBy}`;

  // Clone for total count
  const total = await queryBuilder.getCount();

  if (cursor && cursor !== 'undefined' && cursor !== 'null') {
    try {
      const decodedCursor = Buffer.from(cursor, 'base64').toString('ascii');
      const [sortValueStr, id] = decodedCursor.split('|');
      
      let sortValue: any = sortValueStr;
      if (sortBy.toLowerCase().includes('date') || sortBy.toLowerCase().includes('at')) {
        sortValue = new Date(sortValueStr);
      } else if (!isNaN(Number(sortValueStr))) {
        sortValue = Number(sortValueStr);
      }

      const subOperator = order === 'DESC' ? '<' : '>';

      queryBuilder.andWhere(
        `(${sortByAlias} ${subOperator} :sortValue OR (${sortByAlias} = :sortValue AND ${alias}.id ${subOperator} :id))`,
        { sortValue, id }
      );
    } catch (e) {
      // Invalid cursor
    }
  }

  queryBuilder.addOrderBy(sortByAlias, order);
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
    
    // Get sort value dynamically
    const parts = sortBy.split('.');
    let lastSortValue = lastItem;
    for (const part of parts) {
      lastSortValue = lastSortValue?.[part];
    }

    const sortValueStr = lastSortValue instanceof Date 
      ? lastSortValue.toISOString() 
      : lastSortValue;

    const rawCursor = `${sortValueStr}|${lastItem.id}`;
    nextCursor = Buffer.from(rawCursor).toString('base64');
  }

  return {
    data,
    meta: {
      total,
      limit,
      nextCursor,
      hasMore,
    },
  };
}
