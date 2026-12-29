import '../src/application/config.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import * as argon2 from 'argon2';

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function seed() {
  const accounts = [
    {
      email: 'admin@aura.local',
      password: 'AuraAdmin2026!',
      firstName: 'Alex',
      lastName: 'AURA',
      role: 'ADMIN' as const,
    },
    {
      email: 'camille@aura.local',
      password: 'AuraClient2026!',
      firstName: 'Camille',
      lastName: 'Martin',
      role: 'CUSTOMER' as const,
    },
  ];
  for (const account of accounts) {
    const { password, ...profile } = account;
    await db.user.upsert({
      where: { email: profile.email },
      update: {},
      create: {
        ...profile,
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
      },
    });
  }
  const categories = [
    { slug: 'bagues', name: 'Bagues' },
    { slug: 'colliers', name: 'Colliers' },
    { slug: 'bracelets', name: 'Bracelets' },
    { slug: 'boucles-oreilles', name: 'Boucles d’oreilles' },
  ];
  for (const category of categories)
    await db.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: category,
    });
  const products = [
    {
      slug: 'bague-elan',
      name: 'Bague Élan',
      category: 'bagues',
      material: 'Plaqué or 18 carats',
      priceCents: 7900,
      description:
        'Une courbe sculpturale et une lumière douce. Élan se porte seule ou en accumulation, comme une signature discrète au quotidien.',
      sizes: ['50', '52', '54'],
    },
    {
      slug: 'collier-aube',
      name: 'Collier Aube',
      category: 'colliers',
      material: 'Plaqué or 18 carats',
      priceCents: 11900,
      description:
        'Un pendentif organique posé sur une chaîne délicate. Aube accompagne les gestes simples et capture les premières lumières du jour.',
      sizes: ['40 cm', '45 cm'],
    },
    {
      slug: 'boucles-solstice',
      name: 'Boucles Solstice',
      category: 'boucles-oreilles',
      material: 'Argent 925',
      priceCents: 8900,
      description:
        'Des créoles à la silhouette épurée, polies à la main pour refléter chaque mouvement. Une présence légère qui traverse les saisons.',
      sizes: ['Paire'],
    },
    {
      slug: 'bracelet-lien',
      name: 'Bracelet Lien',
      category: 'bracelets',
      material: 'Plaqué or 18 carats',
      priceCents: 6900,
      description:
        'Une maille souple et généreuse, pensée pour rester près de vous. Le bracelet Lien se ferme d’un geste et s’ajuste à votre poignet.',
      sizes: ['16 cm', '18 cm'],
    },
    {
      slug: 'bague-orbite',
      name: 'Bague Orbite',
      category: 'bagues',
      material: 'Argent 925',
      priceCents: 6500,
      description:
        'Deux lignes se rencontrent dans une silhouette contemporaine. L’argent poli apporte un éclat franc, avec une finition confortable au porté.',
      sizes: ['50', '52', '54'],
    },
    {
      slug: 'collier-nacre',
      name: 'Collier Nacre',
      category: 'colliers',
      material: 'Nacre et plaqué or',
      priceCents: 13900,
      description:
        'La nacre naturelle rencontre une chaîne dorée toute en finesse. Chaque reflet raconte une nuance singulière, chaque pièce est légèrement différente.',
      sizes: ['42 cm'],
    },
    {
      slug: 'bracelet-ondine',
      name: 'Bracelet Ondine',
      category: 'bracelets',
      material: 'Argent 925',
      priceCents: 5900,
      description:
        'Une ligne ondulée inspirée par le mouvement de l’eau. Ce bracelet fin en argent compose un équilibre subtil entre simplicité et caractère.',
      sizes: ['16 cm', '18 cm'],
    },
    {
      slug: 'boucles-eclat',
      name: 'Boucles Éclat',
      category: 'boucles-oreilles',
      material: 'Plaqué or 18 carats',
      priceCents: 9900,
      description:
        'De petites formes martelées qui accrochent la lumière. Éclat apporte une touche précieuse et facile à porter, du matin jusqu’au soir.',
      sizes: ['Paire'],
    },
  ];
  for (const [index, product] of products.entries()) {
    const category = await db.category.findUniqueOrThrow({
      where: { slug: product.category },
    });
    await db.product.upsert({
      where: { slug: product.slug },
      update: {},
      create: {
        slug: product.slug,
        name: product.name,
        description:
          product.description +
          ' Entretien : éviter l’eau, les parfums et les produits ménagers ; nettoyer avec un chiffon doux et ranger dans son écrin.',
        material: product.material,
        categoryId: category.id,
        images: {
          create: [
            {
              url: `/images/product-${index + 1}.svg`,
              altText: `${product.name} — vue de présentation`,
              sortOrder: 0,
            },
          ],
        },
        variants: {
          create: product.sizes.map((size, variantIndex) => ({
            sku: `AURA-${index + 1}-${variantIndex + 1}`,
            size,
            finish: product.material.includes('Argent')
              ? 'Argent poli'
              : 'Or lumineux',
            priceCents: product.priceCents,
            stockOnHand:
              index === 4 && variantIndex === 0 ? 0 : 12 + variantIndex * 3,
          })),
        },
      },
    });
  }
  const camille = await db.user.findUniqueOrThrow({
    where: { email: 'camille@aura.local' },
  });
  if (!(await db.address.findFirst({ where: { userId: camille.id } })))
    await db.address.create({
      data: {
        userId: camille.id,
        firstName: 'Camille',
        lastName: 'Martin',
        line1: '12 rue des Fleurs',
        postalCode: '75011',
        city: 'Paris',
        countryCode: 'FR',
        isDefault: true,
      },
    });
  console.log(
    'Seed AURA terminé : 4 catégories, 8 bijoux, comptes de démonstration disponibles. Les données existantes sont préservées.',
  );
}

try {
  await seed();
} finally {
  await db.$disconnect();
}
