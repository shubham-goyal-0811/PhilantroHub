import { User } from "../models/user.model.js";

// NGO accounts waiting for (or refused) admin verification. Their NGOs and
// tickets are hidden from the public directory until an admin verifies them.
// Accounts without a verification status predate the check and stay visible.
export const hiddenOwnerIds = async () =>
  (await User.find({ "verification.status": { $in: ["pending", "rejected"] } }).select("_id")).map((u) => u._id);

// The public fields of an NGO's owner that listings may show.
export const PUBLIC_OWNER_FIELDS = "fullName username darpanId verification.status";
