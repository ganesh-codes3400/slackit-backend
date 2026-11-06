import prisma from '../config/database.js';
import { uploadImageToCloudinary } from '../utils/cloudinaryUpload.js';
import { getCardPricingForMaterial } from './adminCardPricingService.js';

const DEFAULT_PUBLIC_URL = 'http://localhost:5000';

const toNumber = (value) => Number(value ?? 0);

const safeSlug = (value = '') =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'slackit-card';

const ensureUniqueSlug = async (baseSlug) => {
  let slug = safeSlug(baseSlug);
  let counter = 1;

  while (true) {
    const existingDesign = await prisma.cardDesign.findFirst({
      where: { profileSlug: slug, isDeleted: false },
      select: { id: true },
    });
    const existingLink = await prisma.publicProfileLink.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (!existingDesign && !existingLink) return slug;

    slug = `${safeSlug(baseSlug)}-${counter}`;
    counter += 1;
  }
};

const getCartTotal = (items = []) =>
  items.reduce((sum, item) => sum + toNumber(item.unitPrice) * item.quantity, 0);

const buildDummyPayment = (paymentMethod = 'DUMMY', amount = 0) => ({
  provider: 'DUMMY',
  method: paymentMethod,
  status: 'PENDING',
  reference: `dummy_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  amount,
  currency: 'INR',
  note:
    'This is a backend placeholder payment flow. Replace it with Razorpay/Stripe later when credentials are available.',
});

const httpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getAvailableCardPrice = async (material, client = prisma) => {
  const pricing = await getCardPricingForMaterial(material, client);
  if (!pricing.isAvailable) {
    throw httpError(409, `The ${material} card is currently unavailable`);
  }
  return pricing.price;
};

const refreshCartPricing = async (
  cart,
  client = prisma,
  requireAvailable = true,
) => {
  const materials = [...new Set(cart.items.map((item) => item.material))];
  const pricingByMaterial = new Map(
    await Promise.all(
      materials.map(async (material) => [
        material,
        await getCardPricingForMaterial(material, client),
      ]),
    ),
  );

  const unavailableMaterial = materials.find(
    (material) => !pricingByMaterial.get(material).isAvailable,
  );
  if (requireAvailable && unavailableMaterial) {
    throw httpError(409, `The ${unavailableMaterial} card is currently unavailable`);
  }

  const priceChanges = cart.items.flatMap((item) => {
    const pricing = pricingByMaterial.get(item.material);
    const previousPrice = toNumber(item.unitPrice);
    const currentPrice = toNumber(pricing.price);

    return previousPrice === currentPrice
      ? []
      : [{
          itemId: item.id,
          material: item.material,
          name: pricing.name,
          previousPrice,
          currentPrice,
        }];
  });

  const items = await Promise.all(
    cart.items.map((item) =>
      client.cartItem.update({
        where: { id: item.id },
        data: { unitPrice: pricingByMaterial.get(item.material).price },
      }),
    ),
  );
  const subtotal = getCartTotal(items);
  await client.cart.update({
    where: { id: cart.id },
    data: { totalAmount: subtotal },
  });
  return { items, subtotal, pricingByMaterial, priceChanges };
};

const validateCardDesignReferences = async (userId, { templateId, businessId }) => {
  if (templateId) {
    const template = await prisma.cardTemplate.findFirst({
      where: { id: templateId, isActive: true },
      select: { id: true },
    });
    if (!template) throw httpError(404, 'Active card template not found');
  }

  if (businessId) {
    const business = await prisma.business.findFirst({
      where: { id: businessId, userId, isDeleted: false },
      select: { id: true },
    });
    if (!business) throw httpError(404, 'Business not found for this user');
  }
};

export const listTemplates = async () =>
  prisma.cardTemplate.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'desc' },
  });

export const getMyCardDesigns = async (userId) =>
  prisma.cardDesign.findMany({
    where: { userId, isDeleted: false },
    orderBy: { createdAt: 'desc' },
    include: { publicProfileLink: true },
  });

export const getCardDesignById = async (userId, designId) =>
  prisma.cardDesign.findFirst({
    where: { id: designId, userId, isDeleted: false },
    include: { publicProfileLink: true },
  });

export const createCardDesign = async (userId, payload = {}) => {
  const templateId = payload.templateId || null;
  const businessId = payload.businessId || null;
  await validateCardDesignReferences(userId, { templateId, businessId });

  const data = {
    userId,
    name: payload.name || 'My SlackIt Card',
    businessId,
    templateId,
    material: payload.material || 'PVC',
    frontContent: payload.frontContent ?? {},
    backContent: payload.backContent ?? {},
    themeColors: payload.themeColors ?? {},
    logoUrl: null,
    qrCodeUrl: null,
    isPublished: false,
    isDeleted: false,
  };

  return prisma.cardDesign.create({ data });
};

export const previewCardDesign = async (userId, payload = {}) => {
  const design = {
    userId,
    name: payload.name || 'My SlackIt Card',
    material: payload.material || 'PVC',
    frontContent: payload.frontContent ?? {},
    backContent: payload.backContent ?? {},
    themeColors: payload.themeColors ?? {},
    isPublished: false,
  };

  return { success: true, preview: design };
};

export const updateCardDesign = async (userId, designId, payload = {}) => {
  const existing = await prisma.cardDesign.findFirst({
    where: { id: designId, userId, isDeleted: false },
  });

  if (!existing) return null;

  const updateData = {};
  const allowed = [
    'name',
    'material',
    'frontContent',
    'backContent',
    'themeColors',
  ];

  for (const field of allowed) {
    if (payload[field] !== undefined) updateData[field] = payload[field];
  }

  const templateId = payload.templateId === undefined ? undefined : payload.templateId || null;
  const businessId = payload.businessId === undefined ? undefined : payload.businessId || null;
  if (templateId !== undefined || businessId !== undefined) {
    await validateCardDesignReferences(userId, {
      templateId: templateId === undefined ? existing.templateId : templateId,
      businessId: businessId === undefined ? existing.businessId : businessId,
    });
    if (templateId !== undefined) updateData.templateId = templateId;
    if (businessId !== undefined) updateData.businessId = businessId;
  }

  return prisma.cardDesign.update({
    where: { id: designId },
    data: updateData,
  });
};

export const uploadCardAsset = async (userId, designId, assetType, file) => {
  const assetFields = {
    logo: { field: 'logoUrl', folder: 'slackit/card-design-logos' },
    'qr-code': { field: 'qrCodeUrl', folder: 'slackit/card-design-qr-codes' },
  };
  const asset = assetFields[assetType];
  if (!asset) throw httpError(400, 'Asset type must be logo or qr-code');

  const design = await prisma.cardDesign.findFirst({
    where: { id: designId, userId, isDeleted: false },
    select: { id: true },
  });
  if (!design) throw httpError(404, 'Card design not found');

  const uploaded = await uploadImageToCloudinary(file, asset.folder);
  return prisma.cardDesign.update({
    where: { id: designId },
    data: { [asset.field]: uploaded.url },
  });
};

export const deleteCardDesign = async (userId, designId) => {
  const existing = await prisma.cardDesign.findFirst({
    where: { id: designId, userId, isDeleted: false },
  });

  if (!existing) return null;

  return prisma.cardDesign.update({
    where: { id: designId },
    data: { isDeleted: true, isPublished: false },
  });
};

export const publishCardDesign = async (userId, designId) => {
  const design = await prisma.cardDesign.findFirst({
    where: { id: designId, userId, isDeleted: false },
    include: { publicProfileLink: true },
  });

  if (!design) return null;

  const baseSlug = safeSlug(design.name || `${design.userId}-${design.id}`);
  const uniqueSlug = await ensureUniqueSlug(baseSlug);
  const publicUrl = `${process.env.PUBLIC_SITE_URL || DEFAULT_PUBLIC_URL}/api/public/profile/${uniqueSlug}`;

  const profileLink = await prisma.publicProfileLink.upsert({
    where: { cardDesignId: designId },
    update: {
      slug: uniqueSlug,
      profileUrl: publicUrl,
      isActive: true,
    },
    create: {
      userId,
      cardDesignId: designId,
      slug: uniqueSlug,
      profileUrl: publicUrl,
      isActive: true,
    },
  });

  const publishedDesign = await prisma.cardDesign.update({
    where: { id: designId },
    data: {
      isPublished: true,
      profileSlug: uniqueSlug,
      publicUrl,
    },
    include: { publicProfileLink: true },
  });

  return { ...publishedDesign, publicProfileLink: profileLink };
};

export const unpublishCardDesign = async (userId, designId) => {
  const existing = await prisma.cardDesign.findFirst({
    where: { id: designId, userId, isDeleted: false },
  });

  if (!existing) return null;

  await prisma.publicProfileLink.updateMany({
    where: { cardDesignId: designId },
    data: { isActive: false },
  });

  return prisma.cardDesign.update({
    where: { id: designId },
    data: { isPublished: false },
  });
};

export const getCart = async (userId) => {
  const cart = await prisma.cart.findFirst({
    where: { userId, status: 'ACTIVE' },
    include: {
      items: {
        include: {
          cardDesign: {
            include: { publicProfileLink: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!cart) {
    return {
      id: null,
      status: 'EMPTY',
      itemCount: 0,
      totalAmount: 0,
      items: [],
      priceChanges: [],
      message: 'Add a saved card design before starting checkout.',
      nextAction: 'POST /api/cards/cart/items',
    };
  }

  const { items: pricedItems, subtotal, pricingByMaterial, priceChanges } =
    await refreshCartPricing(cart, prisma, false);

  return {
    ...cart,
    items: cart.items.map((item, index) => ({
      ...item,
      unitPrice: pricedItems[index].unitPrice,
      isAvailable: pricingByMaterial.get(item.material).isAvailable,
    })),
    itemCount: cart.items.length,
    totalAmount: subtotal,
    priceChanges,
    ...(cart.items.length === 0
      ? {
          message: 'Add a saved card design before starting checkout.',
          nextAction: 'POST /api/cards/cart/items',
        }
      : {}),
  };
};

export const addCartItem = async (userId, payload = {}) => {
  const design = await prisma.cardDesign.findFirst({
    where: { id: payload.cardDesignId, userId, isDeleted: false },
    select: { id: true, userId: true, name: true, material: true },
  });

  if (!design) {
    const error = new Error('Card design not found for this user');
    error.statusCode = 404;
    throw error;
  }

  let cart = await prisma.cart.findFirst({
    where: { userId, status: 'ACTIVE' },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: {
        userId,
        status: 'ACTIVE',
        totalAmount: 0,
      },
    });
  }

  const existingItem = await prisma.cartItem.findFirst({
    where: {
      cartId: cart.id,
      cardDesignId: payload.cardDesignId,
      material: payload.material,
      deliveryType: payload.deliveryType || 'STANDARD',
    },
  });

  const unitPrice = await getAvailableCardPrice(payload.material);

  if (existingItem) {
    const item = await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: {
        quantity: existingItem.quantity + Number(payload.quantity || 1),
        selectedOptions: payload.selectedOptions ?? existingItem.selectedOptions,
        deliveryType: payload.deliveryType || existingItem.deliveryType,
        material: payload.material || existingItem.material,
        unitPrice,
      },
    });

    const updatedCart = await prisma.cart.findFirst({
      where: { id: cart.id },
      include: { items: true },
    });

    await prisma.cart.update({
      where: { id: cart.id },
      data: { totalAmount: getCartTotal(updatedCart.items) },
    });

    return item;
  }

  const item = await prisma.cartItem.create({
    data: {
      cartId: cart.id,
      cardDesignId: payload.cardDesignId,
      material: payload.material,
      quantity: Number(payload.quantity || 1),
      unitPrice,
      deliveryType: payload.deliveryType || 'STANDARD',
      selectedOptions: payload.selectedOptions ?? {},
    },
  });

  const updatedCart = await prisma.cart.findFirst({
    where: { id: cart.id },
    include: { items: true },
  });

  await prisma.cart.update({
    where: { id: cart.id },
    data: { totalAmount: getCartTotal(updatedCart.items) },
  });

  return item;
};

export const updateCartItem = async (userId, itemId, payload = {}) => {
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId },
    include: { cart: true },
  });

  if (!item || item.cart.userId !== userId) return null;

  const material = payload.material || item.material;
  const unitPrice = await getAvailableCardPrice(material);
  const previousPrice = toNumber(item.unitPrice);
  const updatedItem = await prisma.cartItem.update({
    where: { id: itemId },
    data: {
      quantity: Number(payload.quantity),
      material,
      unitPrice,
      deliveryType: payload.deliveryType || item.deliveryType,
      selectedOptions: payload.selectedOptions ?? item.selectedOptions,
    },
  });

  const cart = await prisma.cart.findFirst({
    where: { id: item.cartId },
    include: { items: true },
  });

  await prisma.cart.update({
    where: { id: cart.id },
    data: { totalAmount: getCartTotal(cart.items) },
  });

  const currentPrice = toNumber(updatedItem.unitPrice);
  return {
    ...updatedItem,
    priceChange:
      previousPrice === currentPrice
        ? null
        : {
            itemId: updatedItem.id,
            material,
            name: (await getCardPricingForMaterial(material)).name,
            previousPrice,
            currentPrice,
          },
  };
};

export const removeCartItem = async (userId, itemId) => {
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId },
    include: { cart: true },
  });

  if (!item || item.cart.userId !== userId) return null;

  await prisma.cartItem.delete({ where: { id: itemId } });

  const cart = await prisma.cart.findFirst({
    where: { id: item.cartId },
    include: { items: true },
  });

  await prisma.cart.update({
    where: { id: cart.id },
    data: { totalAmount: getCartTotal(cart.items) },
  });

  return true;
};

export const clearCart = async (userId) => {
  const cart = await prisma.cart.findFirst({
    where: { userId, status: 'ACTIVE' },
  });

  if (!cart) return false;

  await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  await prisma.cart.update({
    where: { id: cart.id },
    data: { status: 'CHECKED_OUT', totalAmount: 0 },
  });

  return true;
};

export const previewCheckout = async (userId, payload = {}) => {
  const cart = await prisma.cart.findFirst({
    where: { userId, status: 'ACTIVE' },
    include: { items: true },
  });

  if (!cart || cart.items.length === 0) {
    const error = new Error(
      'Your cart is empty. Add a saved card design using POST /api/cards/cart/items with this same Bearer token, then retry checkout.',
    );
    error.statusCode = 400;
    throw error;
  }

  const address = await prisma.address.findFirst({
    where: { id: payload.shippingAddressId, userId },
  });

  if (!address) {
    const error = new Error('Shipping address not found');
    error.statusCode = 404;
    throw error;
  }

  const billingAddress =
    payload.sameAsShipping !== false
      ? address
      : await prisma.address.findFirst({
          where: { id: payload.billingAddressId, userId },
        });

  if (!billingAddress) {
    const error = new Error('Billing address not found for this user');
    error.statusCode = 404;
    throw error;
  }

  const { items, subtotal, pricingByMaterial, priceChanges } =
    await refreshCartPricing(cart);
  const shippingAmount = 0;
  const taxAmount = 0;
  const totalAmount = subtotal + shippingAmount + taxAmount;
  const dummyPayment = buildDummyPayment(payload.paymentMethod || 'DUMMY', totalAmount);

  return {
    cartId: cart.id,
    subtotal,
    shippingAmount,
    taxAmount,
    totalAmount,
    items: cart.items.map((item, index) => ({
      ...item,
      unitPrice: items[index].unitPrice,
      isAvailable: pricingByMaterial.get(item.material).isAvailable,
    })),
    priceChanges,
    payment: dummyPayment,
    address,
    billingAddress,
    sameAsShipping: billingAddress.id === address.id,
  };
};

export const createOrderFromCart = async (userId, payload = {}) => {
  const cart = await prisma.cart.findFirst({
    where: { userId, status: 'ACTIVE' },
    include: { items: { include: { cardDesign: true } } },
  });

  if (!cart || cart.items.length === 0) {
    const error = new Error(
      'Your cart is empty. Add a saved card design using POST /api/cards/cart/items with this same Bearer token, then retry checkout.',
    );
    error.statusCode = 400;
    throw error;
  }

  const address = await prisma.address.findFirst({
    where: { id: payload.shippingAddressId, userId },
  });

  if (!address) {
    const error = new Error('Shipping address not found');
    error.statusCode = 404;
    throw error;
  }

  const billingAddress =
    payload.sameAsShipping !== false
      ? address
      : await prisma.address.findFirst({
          where: { id: payload.billingAddressId, userId },
        });

  if (!billingAddress) {
    const error = new Error('Billing address not found for this user');
    error.statusCode = 404;
    throw error;
  }

  const paymentMethod = payload.paymentMethod || 'DUMMY';

  const { order, dummyPayment } = await prisma.$transaction(async (tx) => {
    const currentCart = await tx.cart.findFirst({
      where: { id: cart.id, userId, status: 'ACTIVE' },
      include: { items: { include: { cardDesign: true } } },
    });
    if (!currentCart || currentCart.items.length === 0) {
      throw httpError(400, 'Your cart is empty. Add a card item before checkout.');
    }

    const { items, subtotal, pricingByMaterial } =
      await refreshCartPricing(currentCart, tx);
    if (payload.expectedPrices) {
      const expectedPricesByItemId = new Map(
        payload.expectedPrices.map(({ itemId, unitPrice }) => [
          itemId,
          Number(unitPrice),
        ]),
      );
      const checkoutPriceChanges = currentCart.items.flatMap((item) => {
        const pricing = pricingByMaterial.get(item.material);
        const expectedPrice = expectedPricesByItemId.get(item.id);
        const currentPrice = toNumber(pricing.price);

        return expectedPrice === currentPrice
          ? []
          : [{
              itemId: item.id,
              material: item.material,
              name: pricing.name,
              previousPrice: Number.isFinite(expectedPrice)
                ? expectedPrice
                : toNumber(item.unitPrice),
              currentPrice,
            }];
      });

      if (checkoutPriceChanges.length > 0) {
        const error = httpError(
          409,
          'Card pricing changed during checkout. Review the updated prices before placing your order.',
        );
        error.priceChanges = checkoutPriceChanges;
        throw error;
      }
    }

    const cartItemById = new Map(
      currentCart.items.map((item) => [item.id, item]),
    );
    const shippingAmount = 0;
    const taxAmount = 0;
    const totalAmount = subtotal + shippingAmount + taxAmount;
    const payment = buildDummyPayment(paymentMethod, totalAmount);

    const createdOrder = await tx.order.create({
      data: {
        orderNumber: `SLACKIT-${Date.now()}`,
        userId,
        cartId: cart.id,
        shippingAddressId: address.id,
        billingAddressId: billingAddress.id,
        contactEmail: payload.contactEmail || null,
        contactPhone: payload.contactPhone || null,
        subtotal,
        taxAmount,
        shippingAmount,
        totalAmount,
        currency: 'INR',
        status: 'CREATED',
        paymentMethod,
        paymentStatus: 'PENDING',
        paymentProvider: payment.provider,
        paymentReference: payment.reference,
        paymentFailureReason: null,
      },
    });

    await tx.orderTimelineEvent.createMany({
      data: [
        {
          orderId: createdOrder.id,
          type: 'ORDER_STATUS_UPDATED',
          toValue: 'CREATED',
          note: 'Order placed',
          actorUserId: userId,
        },
        {
          orderId: createdOrder.id,
          type: 'PAYMENT_STATUS_UPDATED',
          toValue: 'PENDING',
          note:
            paymentMethod === 'COD'
              ? 'Cash on delivery is due when the order is delivered'
              : 'Payment gateway is not connected; payment is pending',
          actorUserId: userId,
        },
      ],
    });

    await Promise.all(
      items.map((item) =>
        tx.orderItem.create({
          data: {
            orderId: createdOrder.id,
            cardDesignId: item.cardDesignId,
            nameSnapshot: cartItemById.get(item.id)?.cardDesign?.name || 'SlackIt Card',
            material: item.material,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            status: 'CREATED',
            businessId: cartItemById.get(item.id)?.cardDesign?.businessId || null,
            businessNameSnapshot: null,
            designSnapshot: cartItemById.get(item.id)?.cardDesign || null,
          },
        }),
      ),
    );

    await tx.cart.update({
      where: { id: cart.id },
      data: { status: 'CHECKED_OUT', totalAmount: 0 },
    });

    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

    return { order: createdOrder, dummyPayment: payment };
  });

  return {
    ...order,
    payment: dummyPayment,
    checkoutMode: 'DUMMY_PAYMENT',
  };
};

export const getOrders = async (userId) =>
  (await prisma.order.findMany({
    where: { userId },
    include: {
      items: true,
      shippingAddress: true,
      billingAddress: true,
      timelineEvents: {
        include: {
          actorUser: { select: { fullName: true } },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  })).map(toCustomerOrder);

export const getOrderById = async (userId, orderId) =>
  toCustomerOrder(await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: {
      items: true,
      shippingAddress: true,
      billingAddress: true,
      timelineEvents: {
        include: {
          actorUser: { select: { fullName: true } },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  }));

const toCustomerOrder = (order) => {
  if (!order) return null;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    paymentProvider: order.paymentProvider,
    paymentReference: order.paymentReference,
    paymentFailureReason: order.paymentFailureReason,
    subtotal: Number(order.subtotal),
    taxAmount: Number(order.taxAmount),
    shippingAmount: Number(order.shippingAmount),
    totalAmount: Number(order.totalAmount),
    currency: order.currency,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    courierName: order.courierName,
    trackingNumber: order.trackingNumber,
    estimatedDeliveryDate: order.estimatedDeliveryDate,
    actualDeliveredAt: order.actualDeliveredAt,
    shippingAddress: order.shippingAddress,
    items: order.items.map((item) => ({
      id: item.id,
      name: item.nameSnapshot,
      material: item.material,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      status: item.status,
      cardDetails: {
        title: item.designSnapshot?.frontContent?.title || '',
        subtitle: item.designSnapshot?.frontContent?.subtitle || '',
        more: item.designSnapshot?.frontContent?.more || '',
      },
    })),
    timelineEvents: (order.timelineEvents || []).map((event) => ({
      id: event.id,
      type: event.type,
      fromValue: event.fromValue,
      toValue: event.toValue,
      note: event.note,
      actorName: event.actorUser?.fullName || null,
      createdAt: event.createdAt,
    })),
  };
};

export const getPublicCardProfile = async (slug) => {
  const publicLink = await prisma.publicProfileLink.findUnique({
    where: { slug },
    include: {
      cardDesign: {
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              userName: true,
              profileImage: true,
              bio: true,
              city: true,
              state: true,
              country: true,
              twitter: true,
              instagram: true,
              linkedin: true,
              youtube: true,
            },
          },
        },
      },
    },
  });

  if (!publicLink || !publicLink.isActive) return null;

  if (publicLink.cardDesign.isDeleted) return null;

  await prisma.publicProfileLink.update({
    where: { id: publicLink.id },
    data: { scannedCount: { increment: 1 } },
  });

  const { user, ...cardDesign } = publicLink.cardDesign;

  return {
    slug: publicLink.slug,
    profileUrl: publicLink.profileUrl,
    card: {
      id: cardDesign.id,
      name: cardDesign.name,
      material: cardDesign.material,
      logoUrl: cardDesign.logoUrl,
      qrCodeUrl: cardDesign.qrCodeUrl,
      publicUrl: cardDesign.publicUrl,
      frontContent: cardDesign.frontContent,
      backContent: cardDesign.backContent,
      themeColors: cardDesign.themeColors,
    },
    profile: {
      id: user.id,
      fullName: user.fullName,
      userName: user.userName,
      profileImage: user.profileImage,
      bio: user.bio,
      city: user.city,
      state: user.state,
      country: user.country,
      socialLinks: {
        twitter: user.twitter,
        instagram: user.instagram,
        linkedin: user.linkedin,
        youtube: user.youtube,
      },
    },
  };
};

export const logCardScan = async ({ cardDesignId, scannedByUserId, source, ipAddress, userAgent, country, deviceInfo }) => {
  await prisma.cardScan.create({
    data: {
      cardDesignId,
      scannedByUserId: scannedByUserId || null,
      source: source || 'QR',
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      country: country || null,
      deviceInfo: deviceInfo || null,
    },
  });
};
