import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { isTransactionConflict } from './prisma.service.js';

describe('reprise bornée des conflits PostgreSQL', () => {
  const error = (code: string, kind?: string) =>
    new Prisma.PrismaClientKnownRequestError('Erreur de test', {
      code,
      clientVersion: '7',
      meta: kind ? { driverAdapterError: { cause: { kind } } } : undefined,
    });
  it('reconnaît le conflit transactionnel Prisma standard', () => {
    expect(isTransactionConflict(error('P2034'))).toBe(true);
  });
  it('reconnaît également un conflit SQL brut traduit par l’adaptateur PG', () => {
    expect(
      isTransactionConflict(error('P2010', 'TransactionWriteConflict')),
    ).toBe(true);
  });
  it('ne retente pas une requête invalide ni une violation de contrainte', () => {
    expect(
      isTransactionConflict(error('P2010', 'CheckConstraintViolation')),
    ).toBe(false);
    expect(isTransactionConflict(error('P2010'))).toBe(false);
    expect(isTransactionConflict(error('P2002'))).toBe(false);
    expect(isTransactionConflict(new Error('Erreur réseau'))).toBe(false);
  });
});
