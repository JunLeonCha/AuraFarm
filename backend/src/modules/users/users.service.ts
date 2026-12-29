import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AddressDto } from '../../application/dtos.js';
@Injectable()
export class UsersService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  addresses(userId: string) {
    return this.db.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }
  async saveAddress(userId: string, dto: AddressDto, id?: string) {
    return this.db.transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
      if (id && !(await tx.address.findFirst({ where: { id, userId } })))
        throw new NotFoundException('Adresse introuvable');
      if (dto.isDefault)
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      return id
        ? tx.address.update({ where: { id, userId }, data: dto })
        : tx.address.create({ data: Object.assign({}, dto, { userId }) });
    });
  }
}
