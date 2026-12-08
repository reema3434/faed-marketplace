import { listings as initialListings } from "./mockData.js";

const LISTINGS_KEY = "listings";

export function ensureListingsInitialized() {
const raw = localStorage.getItem(LISTINGS_KEY);
if (raw === null) {
const seeded = Array.isArray(initialListings) ? initialListings : [];
localStorage.setItem(LISTINGS_KEY, JSON.stringify(seeded));
return seeded;
}

try {
const parsed = JSON.parse(raw);
return Array.isArray(parsed) ? parsed : [];
} catch {
const seeded = Array.isArray(initialListings) ? initialListings : [];
localStorage.setItem(LISTINGS_KEY, JSON.stringify(seeded));
return seeded;
}
}

export function getListingsFromStorage() {
return ensureListingsInitialized();
}

export function publishSurplusListing(newListing) {
const currentListings = getListingsFromStorage();
const listingRecord = {
id: newListing.id || lst-${Date.now()},
organization_id: newListing.organization_id,
title: newListing.title,
description: newListing.description || "",
image_url: newListing.image_url || "",
material_type: newListing.material_type,
shape: newListing.shape,
color: newListing.color,
treatment: newListing.treatment,
moisture_pct: Number(newListing.moisture_pct ?? 0),
impurities_pct: Number(newListing.impurities_pct ?? 0),
available_qty_kg: Number(newListing.available_qty_kg),
price_per_kg: Number(newListing.price_per_kg),
allow_partial: Boolean(newListing.allow_partial),
min_order_qty_kg: Number(newListing.min_order_qty_kg ?? 0),
pickup_location: newListing.pickup_location,
status: "available",
created_at: new Date().toISOString(),
};

const updatedListings = [listingRecord, ...currentListings];
localStorage.setItem(LISTINGS_KEY, JSON.stringify(updatedListings));
return listingRecord;
}
