import type { Week } from './hours.ts';

export const CATEGORIES = ['Groceries', 'Food', 'Health', 'Hair and beauty', 'Hardware and home', 'Cars and fuel', 'Clothing', 'Banking', 'Services'] as const;
export const AREAS = ['Town Road and Metropolitan Centre', 'Percy Street and Second Avenue', 'Mid-Ennerdale avenues', 'Olympus Road and the star streets', 'Extensions 8 and 9', 'Ennerdale South and Broad Road'] as const;
/** Middle of Ennerdale, and the edges of the map we hold. */
export const CENTRE = { lat: -26.4165, lon: 27.8455 };
export const BOUNDS = { south: -26.447, north: -26.385, west: 27.8, east: 27.89 };

export interface MenuItem { name: string; about: string; price: number | null; soldOut: boolean }
export interface MenuSection { name: string; items: MenuItem[] }
export interface Shop {
  id: number; slug: string; name: string; category: string; area: string; address: string; phone: string;
  lat: number; lon: number; hours: Week | null; logo: string; menuPhoto: string; menu: MenuSection[]; confirmed: boolean; hidden: boolean;
}
export type ShopInput = Omit<Shop, 'id' | 'slug'>;
export type SubmissionKind = 'new' | 'menu' | 'correction';
export interface Submission {
  id: number; kind: SubmissionKind; shopId: number | null; shopName: string; contact: string; createdAt: string;
  payload: { shop?: ShopInput; menu?: MenuSection[]; menuPhoto?: string; message?: string };
}
export const EVENTS = ['visit', 'shop', 'call', 'google', 'waze', 'apple', 'uber', 'bolt', 'search_miss'] as const;
export type EventType = (typeof EVENTS)[number];
