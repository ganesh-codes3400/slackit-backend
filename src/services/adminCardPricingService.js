import prisma from "../config/database.js";

const DEFAULT_CARD_PRICING = [
  {
    material: "PVC",
    name: "PVC NFC Card",
    description: "Lightweight, durable, everyday networking card.",
    price: 999,
    compareAtPrice: 1299,
    isAvailable: true,
    featured: true,
  },
  {
    material: "METAL",
    name: "Metal NFC Card",
    description: "Premium metal card for a professional first impression.",
    price: 2199,
    compareAtPrice: 2699,
    isAvailable: true,
    featured: true,
  },
  {
    material: "WOODEN",
    name: "Wooden NFC Card",
    description: "A distinctive natural finish with NFC functionality.",
    price: 1799,
    compareAtPrice: 2199,
    isAvailable: false,
    featured: false,
  },
];

const CARD_IDS = {
  PVC: "CARD-001",
  METAL: "CARD-002",
  WOODEN: "CARD-003",
};

const ensureDefaultPricing = async (client = prisma) => {
  await Promise.all(
    DEFAULT_CARD_PRICING.map((defaults) =>
      client.cardPricing.upsert({
        where: { material: defaults.material },
        create: defaults,
        update: {},
      }),
    ),
  );
};

const serializeCardPricing = (record, designCount, soldCount) => ({
  id: CARD_IDS[record.material],
  material: record.material,
  name: record.name,
  description: record.description,
  price: Number(record.price),
  compareAtPrice: Number(record.compareAtPrice),
  isAvailable: record.isAvailable,
  status: record.isAvailable ? "Available" : "Unavailable",
  featured: record.featured,
  designs: designCount,
  sold: soldCount,
  updatedAt: record.updatedAt,
  updatedBy: record.updatedBy,
});

export const getAdminCardPricing = async () => {
  await ensureDefaultPricing();

  const [records, designCounts, soldCounts] = await Promise.all([
    prisma.cardPricing.findMany({
      include: {
        updatedBy: {
          select: { id: true, fullName: true, userName: true },
        },
      },
    }),
    prisma.cardDesign.groupBy({
      by: ["material"],
      where: { isDeleted: false },
      _count: { _all: true },
    }),
    prisma.orderItem.groupBy({
      by: ["material"],
      _sum: { quantity: true },
    }),
  ]);
  const designCountByMaterial = new Map(
    designCounts.map(({ material, _count }) => [material, _count._all]),
  );
  const soldCountByMaterial = new Map(
    soldCounts.map(({ material, _sum }) => [material, _sum.quantity || 0]),
  );

  return DEFAULT_CARD_PRICING.map(({ material }) => {
    const record = records.find((item) => item.material === material);
    return serializeCardPricing(
      record,
      designCountByMaterial.get(material) || 0,
      soldCountByMaterial.get(material) || 0,
    );
  });
};

export const getPublicCardPricing = async () => {
  await ensureDefaultPricing();

  const records = await prisma.cardPricing.findMany({
    select: {
      material: true,
      name: true,
      description: true,
      price: true,
      compareAtPrice: true,
      isAvailable: true,
    },
  });

  return DEFAULT_CARD_PRICING.map(({ material }) => {
    const record = records.find((item) => item.material === material);
    return {
      material: record.material,
      name: record.name,
      description: record.description,
      price: Number(record.price),
      compareAtPrice: Number(record.compareAtPrice),
      isAvailable: record.isAvailable,
    };
  });
};

export const getCardPricingForMaterial = async (material, client = prisma) => {
  await ensureDefaultPricing(client);
  return client.cardPricing.findUnique({ where: { material } });
};

export const updateAdminCardPricing = async (material, payload, updatedById) => {
  await ensureDefaultPricing();
  await prisma.cardPricing.update({
    where: { material },
    data: { ...payload, updatedById },
  });
  const cards = await getAdminCardPricing();
  return cards.find((card) => card.material === material);
};
