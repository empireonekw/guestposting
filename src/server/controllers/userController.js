import User from '../models/User';
import Order from '../models/Order';
import { json, serverError, getPaging } from '../http';
import { loadSellerProfile } from '../sellerProfile';

export const getUserProfile = async (request, params, authUser) => {
  try {
    const user = await User.findById(authUser.id).select('-password');

    const orders = await Order.find({
      $or: [{ buyer: authUser.id }, { seller: authUser.id }],
      kind: { $ne: 'self' },
    });

    const stats = {
      totalOrders: orders.length,
      completedOrders: orders.filter(o => o.status === 'completed').length,
      totalVolume: orders
        .filter(o => o.status === 'completed')
        .reduce((acc, curr) => acc + curr.price, 0)
    };

    return json({ user, stats });
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/users/seller/:id?page=: the public seller page as JSON.
export const getPublicSellerProfile = async (request, params) => {
  try {
    const { page } = getPaging(request, { defaultLimit: 10, maxLimit: 10 });
    const profile = await loadSellerProfile(params.id, { page });
    if (!profile) return json({ message: 'Seller not found' }, 404);
    return json(profile);
  } catch (error) {
    return serverError(error);
  }
};
