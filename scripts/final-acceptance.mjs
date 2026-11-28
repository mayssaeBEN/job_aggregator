const apiBaseUrl = process.env.ACCEPTANCE_API_URL ?? "http://127.0.0.1:3000/api";
const frontendBaseUrl = process.env.ACCEPTANCE_FRONTEND_URL ?? "http://127.0.0.1:5173";
const adminEmail = process.env.ACCEPTANCE_ADMIN_EMAIL ?? "admin.1@epitech.eu";
const adminPassword = process.env.ACCEPTANCE_ADMIN_PASSWORD;

if (!adminPassword) {
  throw new Error("ACCEPTANCE_ADMIN_PASSWORD is required");
}

const results = [];

function pass(name, detail = "") {
  results.push({ name, status: "PASS", detail });
  console.log(`PASS ${name}${detail ? ` — ${detail}` : ""}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers);
  if (options.cookie) headers.set("Cookie", options.cookie);
  if (options.body !== undefined) headers.set("Content-Type", "application/json");

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const expected = options.expected ?? 200;
  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (response.status !== expected) {
    throw new Error(
      `${options.method ?? "GET"} ${path}: expected ${expected}, got ${response.status} ${text}`,
    );
  }
  return { response, payload };
}

async function checkFrontend(path) {
  const response = await fetch(`${frontendBaseUrl}${path}`);
  assert(response.status === 200, `Frontend ${path}: expected 200, got ${response.status}`);
  const html = await response.text();
  assert(html.includes('<div id="root">'), `Frontend ${path}: React root is missing`);
}

function sessionCookie(response) {
  const header = response.headers.get("set-cookie");
  assert(header, "Authentication response did not set a session cookie");
  return header.split(";", 1)[0];
}

const suffix = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
const user = {
  name: "Recette Finale",
  email: `acceptance-${suffix}@example.com`,
  password: "Acceptance-pass1!",
};

let userCookie;
let adminCookie;
let offer;
let applicationId;
let originalOfferStatus;

try {
  const health = await request("/health");
  assert(health.payload?.data?.status === "ok", "API health status is not ok");
  assert(health.payload?.data?.database === "up", "Database health status is not up");
  pass("Infrastructure", "API et MySQL disponibles");

  for (const path of ["/", "/offres", "/connexion", "/admin"]) await checkFrontend(path);
  pass("Frontend", "routes publiques et SPA accessibles");

  const offers = await request("/offers?limit=1");
  assert(offers.payload?.data?.length === 1, "No active offer is available for acceptance");
  offer = offers.payload.data[0];
  originalOfferStatus = offer.status;
  await request(`/offers/${offer.id}`);
  pass("Offres", "liste, pagination et détail accessibles");

  const registration = await request("/auth/register", {
    method: "POST",
    expected: 201,
    body: user,
  });
  userCookie = sessionCookie(registration.response);
  const me = await request("/auth/me", { cookie: userCookie });
  assert(me.payload?.data?.user?.role === "USER", "Registered account is not a USER");
  pass("Authentification utilisateur", user.email);

  const filtered = await request(
    `/offers?location=${encodeURIComponent(offer.location)}&limit=5`,
  );
  assert(filtered.payload?.data?.length > 0, "Location filter returned no offer");
  pass("Recherche et filtres", `lieu=${offer.location}`);

  await request("/profile", {
    method: "PATCH",
    cookie: userCookie,
    body: {
      location: offer.location,
      skills: offer.skills.slice(0, 2).map((skill) => skill.name),
      preferences: {
        contractTypes: [offer.contractType],
        remotePreference: offer.remoteMode,
        keywords: [offer.title.split(/\s+/)[0]],
      },
    },
  });
  const profile = await request("/profile", { cookie: userCookie });
  assert(profile.payload?.data?.location === offer.location, "Profile update was not persisted");
  pass("Profil", "préférences persistées");

  await request(`/favorites/${offer.id}`, {
    method: "POST",
    expected: 201,
    cookie: userCookie,
  });
  const favorites = await request("/favorites", { cookie: userCookie });
  assert(
    favorites.payload?.data?.some((favorite) => favorite.offer.id === offer.id),
    "Favorite was not persisted",
  );
  pass("Favoris", "ajout et lecture réussis");

  const application = await request("/applications", {
    method: "POST",
    expected: 201,
    cookie: userCookie,
    body: { offerId: offer.id, status: "APPLIED", notes: "Recette automatisée" },
  });
  applicationId = application.payload?.data?.id;
  assert(applicationId, "Application id is missing");
  await request(`/applications/${applicationId}`, {
    method: "PATCH",
    cookie: userCookie,
    body: { status: "INTERVIEW" },
  });
  const applications = await request("/applications", { cookie: userCookie });
  assert(
    applications.payload?.data?.some(
      (candidate) => candidate.id === applicationId && candidate.status === "INTERVIEW",
    ),
    "Application update was not persisted",
  );
  pass("Candidatures", "création, modification et lecture réussies");

  const recommendations = await request("/recommendations?limit=3", { cookie: userCookie });
  assert(Array.isArray(recommendations.payload?.data), "Recommendations data is missing");
  assert(recommendations.payload?.meta, "Recommendations metadata is missing");
  pass("Recommandations", `${recommendations.payload.data.length} résultat(s)`);

  await request("/admin/users", { cookie: userCookie, expected: 403 });
  pass("Contrôle des rôles", "un USER reçoit 403 sur l’administration");

  const login = await request("/auth/login", {
    method: "POST",
    body: { email: adminEmail, password: adminPassword },
  });
  adminCookie = sessionCookie(login.response);
  const adminMe = await request("/auth/me", { cookie: adminCookie });
  assert(adminMe.payload?.data?.user?.role === "ADMIN", "Seed account is not an ADMIN");

  const users = await request("/admin/users?limit=100", { cookie: adminCookie });
  assert(
    users.payload?.data?.some((candidate) => candidate.email === user.email),
    "New user is missing from administration",
  );
  const adminOffers = await request("/admin/offers?limit=1", { cookie: adminCookie });
  assert(adminOffers.payload?.data?.length === 1, "Admin offer list is empty");
  await request(`/admin/offers/${offer.id}/status`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { status: "ARCHIVED" },
  });
  await request(`/admin/offers/${offer.id}/status`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { status: originalOfferStatus },
  });
  pass("Administration", "utilisateurs, offres et modération validés");

  await request(`/favorites/${offer.id}`, {
    method: "DELETE",
    expected: 204,
    cookie: userCookie,
  });
  await request(`/applications/${applicationId}`, {
    method: "DELETE",
    expected: 204,
    cookie: userCookie,
  });
  applicationId = undefined;
  pass("Nettoyage", "favori et candidature temporaires supprimés");

  await request("/auth/logout", { method: "POST", expected: 204, cookie: userCookie });
  await request("/auth/me", { expected: 401, cookie: userCookie });
  pass("Déconnexion", "session utilisateur révoquée");
} finally {
  if (userCookie && offer?.id) {
    await request(`/favorites/${offer.id}`, {
      method: "DELETE",
      expected: 204,
      cookie: userCookie,
    }).catch(() => undefined);
  }
  if (userCookie && applicationId) {
    await request(`/applications/${applicationId}`, {
      method: "DELETE",
      expected: 204,
      cookie: userCookie,
    }).catch(() => undefined);
  }
  if (adminCookie && offer?.id && originalOfferStatus) {
    await request(`/admin/offers/${offer.id}/status`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: originalOfferStatus },
    }).catch(() => undefined);
  }
}

console.log(`\nRecette terminée : ${results.length} contrôles réussis.`);
