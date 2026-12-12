const Order = require('../models/Order');
const Product = require('../models/Product');
const Event = require('../models/Event');
const Booth = require('../models/Booth');
const { emitOrderStatusUpdated, emitStockUpdated } = require('../sockets');

let workerInterval = null;

async function releaseExpiredOrderReservations() {
  const now = new Date();
  const expiredOrders = await Order.find({
    holdExpiresAt: { $lt: now },
    status: { $in: ['placed'] },
    paymentStatus: 'pending',
  });

  for (const order of expiredOrders) {
    order.status = 'cancelled';
    order.paymentStatus = 'failed';
    await order.save();

    for (const item of order.items) {
      const updatedProduct = await Product.findOneAndUpdate(
        { _id: item.productId, reservedCount: { $gte: item.quantity } },
        { $inc: { reservedCount: -item.quantity } },
        { new: true }
      );
      if (updatedProduct) {
        const availableStock = Math.max(
          0,
          updatedProduct.stockCount - updatedProduct.reservedCount
        );
        emitStockUpdated(order.boothId, {
          boothId: order.boothId.toString(),
          itemId: updatedProduct._id.toString(),
          stock: availableStock,
          inStock: updatedProduct.isAvailable && availableStock > 0,
        });
      }
    }

    emitOrderStatusUpdated(order);
  }
}

async function archiveExpiredLiveEvents() {
  const now = new Date();
  const expiredEvents = await Event.find({
    status: 'live',
    autoCloseEnabled: true,
    endTime: { $lt: now },
  });

  if (expiredEvents.length === 0) return;

  const eventIds = expiredEvents.map((ev) => ev._id);
  await Event.updateMany({ _id: { $in: eventIds } }, { $set: { status: 'archived' } });
  await Booth.updateMany(
    { eventId: { $in: eventIds } },
    { $set: { isArchived: true, isAcceptingOrders: false } }
  );
}

async function runLifecyclePass() {
  try {
    await releaseExpiredOrderReservations();
    await archiveExpiredLiveEvents();
  } catch (err) {
    console.error('[LifecycleWorker] Error during sweep:', err.message);
  }
}

function startLifecycleWorker() {
  if (workerInterval) return workerInterval;
  workerInterval = setInterval(runLifecyclePass, 60 * 1000);
  return workerInterval;
}

function stopLifecycleWorker() {
  if (workerInterval) {
    clearInterval(workerInterval);
    workerInterval = null;
  }
}

module.exports = {
  runLifecyclePass,
  startLifecycleWorker,
  stopLifecycleWorker,
};
