// الطلبات (العضوة الرابعة). الإجمالي والتحقق والخصم كلها في الخادم.
import { api } from './api';

export const STATUS_LABEL = { pending: 'بانتظار الرد', accepted: 'مقبول', rejected: 'مرفوض' };
export const createOrder = (listing_id, requested_qty_kg) => api('/orders', { method: 'POST', body: { listing_id, requested_qty_kg } });
export const listOrders = (dir) => api(`/orders?dir=${dir}`);
export const decideOrder = (id, status) => api(`/orders/${id}`, { method: 'PATCH', body: { status } });
