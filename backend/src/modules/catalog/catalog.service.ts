import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { ProductQueryDto } from '../../application/dtos.js';
import { availableStock } from '../../domain/commerce.js';
export const productInclude = {
  category: true,
  images: { orderBy: { sortOrder: 'asc' as const } },
  variants: true,
} satisfies Prisma.ProductInclude;
type ProductRecord = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;
export function presentProduct(product: ProductRecord, admin = false) {
  const variants = product.variants
    .filter((variant) => admin || variant.isActive)
    .map((variant) => ({
      ...variant,
      availableStock: availableStock(
        variant.stockOnHand,
        variant.stockReserved,
      ),
    }));
  return {
    ...product,
    variants,
    priceCents: variants.length
      ? Math.min(...variants.map((v) => v.priceCents))
      : 0,
  };
}
@Injectable()
export class CatalogService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  categories() {
    return this.db.category.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }
  async products(query: ProductQueryDto) {
    const conditions = [
      Prisma.sql`p."isActive" = true AND c."isActive" = true AND v."isActive" = true`,
    ];
    if (query.search)
      conditions.push(Prisma.sql`p.name ILIKE ${'%' + query.search + '%'}`);
    if (query.category) conditions.push(Prisma.sql`c.slug = ${query.category}`);
    if (query.material)
      conditions.push(
        Prisma.sql`p.material ILIKE ${'%' + query.material + '%'}`,
      );
    const having = [];
    if (query.minPrice !== undefined)
      having.push(Prisma.sql`MIN(v."priceCents") >= ${query.minPrice}`);
    if (query.maxPrice !== undefined)
      having.push(Prisma.sql`MIN(v."priceCents") <= ${query.maxPrice}`);
    const base = Prisma.sql`FROM "Product" p JOIN "Category" c ON c.id = p."categoryId" JOIN "ProductVariant" v ON v."productId"=p.id WHERE ${Prisma.join(conditions, ' AND ')} GROUP BY p.id ${having.length ? Prisma.sql`HAVING ${Prisma.join(having, ' AND ')}` : Prisma.empty}`;
    const sort =
      query.sort === 'price-asc'
        ? Prisma.sql`MIN(v."priceCents") ASC, p.id`
        : query.sort === 'price-desc'
          ? Prisma.sql`MIN(v."priceCents") DESC, p.id`
          : Prisma.sql`p."createdAt" DESC, p.id`;
    const [ids, counts] = await Promise.all([
      this.db.$queryRaw<{ id: string }[]>(
        Prisma.sql`SELECT p.id ${base} ORDER BY ${sort} LIMIT ${query.limit} OFFSET ${(query.page - 1) * query.limit}`,
      ),
      this.db.$queryRaw<{ total: bigint }[]>(
        Prisma.sql`SELECT COUNT(*) AS total FROM (SELECT p.id ${base}) matched`,
      ),
    ]);
    const products = await this.db.product.findMany({
      where: { id: { in: ids.map((p) => p.id) } },
      include: productInclude,
    });
    const items = ids.map(({ id }) =>
      presentProduct(products.find((p) => p.id === id)!),
    );
    const total = Number(counts[0]?.total ?? 0);
    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    };
  }
  async product(slug: string) {
    const product = await this.db.product.findFirst({
      where: { slug, isActive: true, category: { isActive: true } },
      include: productInclude,
    });
    if (!product) throw new NotFoundException('Bijou introuvable');
    return presentProduct(product);
  }
}
