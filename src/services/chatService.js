// المحادثات (العضوة الرابعة)
import { api } from './api';

export const openConversation = (listing_id) => api('/conversations', { method: 'POST', body: { listing_id } });
export const listConversations = () => api('/conversations');
export const getConversation = (id) => api(`/conversations/${id}`);
export const sendMessage = (id, body) => api(`/conversations/${id}/messages`, { method: 'POST', body: { body } });
