import ProtectedRoute from "~/components/ProtectedRoute";
import AdminDashboard from "~/components/AdminDashboard";
import { NOINDEX } from "~/lib/seo";

export function meta() {
  return [{ title: "Admin · PhilantroHub" }, NOINDEX];
}

export default function Admin() {
  return (
    <ProtectedRoute allowedRoles={["Admin"]}>
      <AdminDashboard />
    </ProtectedRoute>
  );
}
