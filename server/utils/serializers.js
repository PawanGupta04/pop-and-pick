function formatRelativeTime(dateValue) {
  if (!dateValue) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateValue).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function formatClock(dateValue) {
  if (!dateValue) return '';
  return new Date(dateValue).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).toUpperCase();
}

function formatEventDate(dateValue) {
  if (!dateValue) return '';
  return new Date(dateValue).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function formatEventTimeWindow(startTime, endTime) {
  if (!startTime || !endTime) return '';
  const startLabel = formatClock(startTime);
  const endLabel = formatClock(endTime);
  if (!startLabel || !endLabel) return '';
  return `${startLabel} – ${endLabel}`;
}

function serializeProduct(product) {
  const availableStock = Math.max(0, (product.stockCount || 0) - (product.reservedCount || 0));
  const inStock = Boolean(product.isAvailable) && availableStock > 0;
  return {
    id: product._id.toString(),
    boothId: product.boothId ? product.boothId.toString() : undefined,
    name: product.name,
    description: product.description,
    price: product.price,
    stockCount: product.stockCount,
    reservedCount: product.reservedCount,
    availableStock,
    stock: availableStock,
    category: product.category,
    imageUrl: product.imageUrl,
    image: product.imageUrl,
    isAvailable: product.isAvailable,
    inStock,
  };
}

function serializeBooth(booth, products = [], eventObj = null) {
  const serializedProducts = products.map(serializeProduct);
  const lowStock = serializedProducts.some((p) => p.inStock && p.availableStock <= 5);
  return {
    id: booth._id.toString(),
    slug: booth.slug,
    eventId: booth.eventId?._id ? booth.eventId._id.toString() : String(booth.eventId || ''),
    eventName: eventObj?.title || booth.eventId?.title || '',
    vendorId: booth.vendorId?._id ? booth.vendorId._id.toString() : String(booth.vendorId || ''),
    stallCode: booth.stallCode,
    shortStall: booth.shortStall || `Stall ${booth.stallCode}`,
    zone: booth.zone,
    displayName: booth.displayName,
    name: booth.displayName,
    category: booth.category,
    description: booth.description,
    bannerImage: booth.bannerImage,
    image: booth.bannerImage,
    avgPrepMinutes: booth.avgPrepMinutes,
    waitMinutes: booth.avgPrepMinutes,
    isAcceptingOrders: booth.isAcceptingOrders,
    acceptingOrders: booth.isAcceptingOrders,
    isArchived: booth.isArchived,
    lowStock,
    items: serializedProducts,
  };
}

function serializeEvent(event, extra = {}) {
  const coords = event.location?.coordinates || [72.8687, 19.0653];
  return {
    id: event._id.toString(),
    slug: event.slug,
    title: event.title,
    description: event.description,
    category: event.category,
    categoryLabel: event.categoryLabel || event.category,
    bannerImage: event.bannerImage,
    image: event.bannerImage,
    heroImage: event.heroImage || event.bannerImage,
    trailerUrl: event.trailerUrl || event.promoVideoUrl || '',
    promoVideoUrl: event.promoVideoUrl || event.trailerUrl || '',
    performers: Array.isArray(event.performers)
      ? event.performers.map((p) => ({
          id: p._id ? p._id.toString() : undefined,
          name: p.name,
          stageRole: p.stageRole || 'Headliner',
          genre: p.genre || '',
          credentials: p.credentials || '',
          bio: p.bio || '',
          photoUrl: p.photoUrl || '/images/hero-karan-aujla.jpg',
          setTime: p.setTime || '',
          videoUrl: p.videoUrl || p.socials?.youtube || '',
          isVerified: p.isVerified !== false,
          socials: {
            instagram: p.socials?.instagram || '',
            spotify: p.socials?.spotify || '',
            youtube: p.socials?.youtube || p.videoUrl || '',
          },
        }))
      : [],
    organizerId: event.organizerId?._id
      ? event.organizerId._id.toString()
      : String(event.organizerId || ''),
    venueName: event.venueName,
    venue: event.venueName,
    shortVenue: event.shortVenue || event.venueName,
    city: event.city,
    location: event.location,
    lng: coords[0],
    lat: coords[1],
    coordinatesText: event.coordinatesText || `${coords[1].toFixed(4)}° N, ${coords[0].toFixed(4)}° E`,
    pinX: event.pinX ?? 46,
    pinY: event.pinY ?? 48,
    startTime: event.startTime,
    endTime: event.endTime,
    date: event.dateLabel || formatEventDate(event.startTime),
    formattedDate: formatEventDate(event.startTime) || event.dateLabel || '',
    timeWindow: event.timeWindow || formatEventTimeWindow(event.startTime, event.endTime),
    dateTimeLabel: (() => {
      const datePart = formatEventDate(event.startTime) || event.dateLabel || '';
      const timePart = event.timeWindow || formatEventTimeWindow(event.startTime, event.endTime);
      return datePart && timePart ? `${datePart} • ${timePart}` : datePart || timePart;
    })(),
    avgWait: event.avgWait || '3–5 mins',
    featured: Boolean(event.featured),
    status: event.status,
    autoCloseEnabled: event.autoCloseEnabled,
    autoCloseRule: event.autoCloseEnabled,
    onsiteQrEnabled: event.onsiteQrEnabled,
    onsiteQrRule: event.onsiteQrEnabled,
    totalSlots: event.totalSlots || 50,
    boothsCount: extra.boothsCount ?? 0,
    approvedBoothsCount: extra.boothsCount ?? 0,
    ordersCount: extra.ordersCount ?? 0,
    gmv: extra.gmv ?? '₹0',
    organizerEarnings: extra.organizerEarnings ?? '₹0',
    distanceKm: extra.distanceKm,
  };
}

function serializeOrder(order) {
  const booth = order.boothId && order.boothId.displayName ? order.boothId : null;
  const event = order.eventId && order.eventId.title ? order.eventId : null;
  const customer = order.customerId && order.customerId.name ? order.customerId : null;

  const holdSeconds = order.holdExpiresAt
    ? Math.max(0, Math.floor((new Date(order.holdExpiresAt).getTime() - Date.now()) / 1000))
    : 0;

  return {
    id: order._id.toString(),
    orderCode: order.orderCode,
    pickupPin: order.pickupPin,
    pin: order.pickupPin,
    qrToken: order.qrToken,
    customerId: customer ? customer._id.toString() : String(order.customerId || ''),
    customerName: customer?.name || 'Attendee',
    customerEmail: customer?.email || '',
    eventId: event ? event._id.toString() : String(order.eventId || ''),
    eventName: event?.title || '',
    venueName: event?.shortVenue || event?.venueName || '',
    eventVenueName: event?.venueName || event?.shortVenue || '',
    eventCity: event?.city || '',
    eventLocation: event?.location || null,
    boothId: booth ? booth._id.toString() : String(order.boothId || ''),
    boothName: booth?.displayName || '',
    stallCode: booth?.stallCode ? `Stall ${booth.stallCode}` : '',
    zoneName: booth?.zone ? `Zone ${booth.zone}` : '',
    items: (order.items || []).map((i) => ({
      id: i.productId ? i.productId.toString() : i.name,
      productId: i.productId ? i.productId.toString() : undefined,
      name: i.name,
      price: i.price,
      quantity: i.quantity,
      qty: i.quantity,
    })),
    orderMode: order.orderMode,
    mode: order.orderMode === 'onsite_qr' ? 'onsite' : 'preorder',
    amounts: order.amounts,
    subtotal: order.amounts?.subtotal ?? 0,
    platformFee: order.amounts?.platformFee ?? 0,
    gst: order.amounts?.gst ?? 0,
    total: order.amounts?.total ?? 0,
    razorpayOrderId: order.razorpayOrderId,
    razorpayPaymentId: order.razorpayPaymentId,
    txnId: order.razorpayPaymentId || order.razorpayOrderId,
    paymentStatus: order.paymentStatus,
    status: order.status,
    holdExpiresAt: order.holdExpiresAt,
    holdSeconds,
    placedAt: formatClock(order.createdAt),
    placedAgo: formatRelativeTime(order.createdAt),
    prepStartedAt: order.prepStartedAt ? formatClock(order.prepStartedAt) : null,
    readyAt: order.readyAt ? formatClock(order.readyAt) : null,
    collectedAt: order.collectedAt ? formatClock(order.collectedAt) : null,
    createdAt: order.createdAt,
  };
}

function serializeApplication(app) {
  const vendor = app.vendorId && app.vendorId.name ? app.vendorId : null;
  return {
    id: app._id.toString(),
    eventId: app.eventId ? app.eventId.toString() : '',
    vendorId: vendor ? vendor._id.toString() : String(app.vendorId || ''),
    name: app.businessName,
    businessName: app.businessName,
    category: app.category,
    summary: app.summary || `${vendor?.name || 'Vendor'} application`,
    requestedZone: app.requestedZone,
    assignedStall: app.assignedStallCode,
    assignedStallCode: app.assignedStallCode,
    stallOptions: app.stallOptions,
    status: app.status === 'rejected' ? 'waitlisted' : app.status,
    canonicalStatus: app.status,
    appliedAgo:
      app.status === 'approved'
        ? `Approved • Stall ${app.assignedStallCode}`
        : app.status === 'rejected'
        ? 'Declined / Waitlisted'
        : `Applied ${formatRelativeTime(app.createdAt)}`,
    createdAt: app.createdAt,
  };
}

function serializeReview(review) {
  const author = review.userId && review.userId.name ? review.userId : null;
  const ev = review.eventId && review.eventId.title ? review.eventId : null;
  return {
    id: review._id.toString(),
    eventId: ev ? ev._id.toString() : String(review.eventId || ''),
    eventTitle: ev?.title || '',
    userId: author ? author._id.toString() : String(review.userId || ''),
    userName: author?.name || 'Attendee',
    userAvatarUrl: author?.avatarUrl || '',
    rating: Number(review.rating || 5),
    comment: review.comment || '',
    createdAt: review.createdAt,
    createdAgo: formatRelativeTime(review.createdAt),
  };
}

module.exports = {
  serializeProduct,
  serializeBooth,
  serializeEvent,
  serializeOrder,
  serializeApplication,
  serializeReview,
};
