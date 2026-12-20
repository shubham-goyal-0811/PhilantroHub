import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("login", "routes/login.tsx"),
  route("login/signup", "routes/signup.tsx"),
  route("ngo", "routes/ngo.tsx"),
  route("view-more/:name", "routes/view-more.tsx"),
  route("users/profile", "routes/profile.tsx"),
  route("users/listing/:id?", "routes/listing.tsx"),
  route("admin", "routes/admin.tsx"),
  route("api/*", "routes/api-proxy.ts"),
  route("robots.txt", "routes/robots.ts"),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("health", "routes/health.tsx"),
] satisfies RouteConfig;
