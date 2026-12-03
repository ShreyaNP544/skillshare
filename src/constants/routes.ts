export const ROUTES = {
  home: "/",
  login: "/login",
  signup: "/signup",
  verify: "/verify",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  onboarding: "/onboarding",
  dashboard: "/dashboard",
  explore: "/explore",
  matches: "/matches",
  skills: "/skills",
  availability: "/availability",
  requests: "/requests",
  request: (id: string) => `/requests/${id}`,
  projects: "/projects",
  project: (id: string) => `/projects/${id}`,
  newProject: "/projects/new",
  notifications: "/notifications",
  settings: "/settings",
  profile: (username: string) => `/u/${username}`,
  admin: "/admin",
  adminUsers: "/admin/users",
  adminSkills: "/admin/skills",
  adminReports: "/admin/reports",
  adminAudit: "/admin/audit",
  adminSettings: "/admin/settings",
} as const;

/** Pages only for signed-out users. Signed-in users are sent to the dashboard. */
export const AUTH_ROUTES = [
  ROUTES.login,
  ROUTES.signup,
  ROUTES.verify,
  ROUTES.forgotPassword,
  ROUTES.resetPassword,
];

/** Path prefixes that need a signed-in user. */
export const PROTECTED_PREFIXES = [
  ROUTES.onboarding,
  ROUTES.dashboard,
  ROUTES.explore,
  ROUTES.matches,
  ROUTES.skills,
  ROUTES.availability,
  ROUTES.requests,
  ROUTES.projects,
  ROUTES.notifications,
  ROUTES.settings,
  "/u/",
  ROUTES.admin,
];
