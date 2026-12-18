import ProtectedRoute from "~/components/ProtectedRoute";
import AdminDashboard from "~/components/AdminDashboard";

export function meta() {
  return [{ title: "Admin · PhilantroHub" }];
}

export default function Admin() {
  return (
    <ProtectedRoute allowedRoles={["Admin"]}>
      <AdminDashboard />
    </ProtectedRoute>
  );
}
