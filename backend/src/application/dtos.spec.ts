import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  AddressDto,
  CategoryDto,
  LoginDto,
  ProductQueryDto,
  RegisterDto,
} from './dtos.js';

describe('validation et normalisation des entrées HTTP', () => {
  it('supprime les espaces périphériques de l’email sans modifier le mot de passe', () => {
    const dto = plainToInstance(LoginDto, {
      email: '  camille@aura.local  ',
      password: ' MotDePasse2026! ',
    });
    expect(dto.email).toBe('camille@aura.local');
    expect(dto.password).toBe(' MotDePasse2026! ');
    expect(validateSync(dto)).toEqual([]);
  });
  it('refuse un prénom ou un nom constitué uniquement d’espaces', () => {
    const dto = plainToInstance(RegisterDto, {
      email: 'camille@aura.local',
      password: 'MotDePasse2026!',
      firstName: '   ',
      lastName: '   ',
    });
    const errors = validateSync(dto).map((error) => error.property);
    expect(errors).toContain('firstName');
    expect(errors).toContain('lastName');
  });
  it('refuse les champs d’adresse vides après normalisation', () => {
    const dto = plainToInstance(AddressDto, {
      firstName: 'Camille',
      lastName: 'Test',
      line1: '   ',
      postalCode: '75001',
      city: '  ',
      countryCode: 'FR',
    });
    const errors = validateSync(dto).map((error) => error.property);
    expect(errors).toContain('line1');
    expect(errors).toContain('city');
  });
  it('normalise les libellés et slugs de catégorie', () => {
    const dto = plainToInstance(CategoryDto, {
      name: ' Bagues ',
      slug: ' bagues ',
    });
    expect(dto.name).toBe('Bagues');
    expect(dto.slug).toBe('bagues');
    expect(validateSync(dto)).toEqual([]);
  });
  it.each([
    { page: '1e308' },
    { minPrice: '1e308' },
    { maxPrice: '1e308' },
    { limit: '61' },
  ])('borne les paramètres avant leur utilisation SQL : %j', (query) => {
    const dto = plainToInstance(ProductQueryDto, query);
    expect(validateSync(dto).length).toBeGreaterThan(0);
  });
  it('convertit les paramètres valides du catalogue et conserve ses valeurs par défaut', () => {
    const dto = plainToInstance(ProductQueryDto, {
      page: '2',
      limit: '12',
      minPrice: '5000',
    });
    expect(dto).toMatchObject({
      page: 2,
      limit: 12,
      minPrice: 5000,
      sort: 'recent',
    });
    expect(validateSync(dto)).toEqual([]);
  });
});
