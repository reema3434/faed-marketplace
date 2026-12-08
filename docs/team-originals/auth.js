const current = getCurrentOrganization();

if (current && current.id === orgId) {
localStorage.setItem(
CURRENT_ORG_KEY,
JSON.stringify(orgs[index])
);
}

return orgs[index];
}

// 6. Get all organizations
export function getAllOrganizations() {
return loadOrganizations();
}

// 7. Get public organization profile and active listings
export function getPublicOrganizationProfile(orgId) {
const orgs = loadOrganizations();

const org = orgs.find(
(item) => item.id === orgId
);

if (!org) {
throw new Error("المنشأة غير موجودة");
}

const orgListings = loadListings().filter(
(item) =>
item.organization_id === orgId &&
item.status === "available"
);

return {
id: org.id,
name: org.name,
city: org.city,
region: org.region,
phone: org.phone,
email: org.email,
logo_url: org.logo_url,
active_listings: orgListings,
};
}