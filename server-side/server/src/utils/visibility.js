import { User } from "../models/user.model.js";

// NGO accounts waiting for (or refused) admin verification. Their NGOs and
// tickets are hidden from the public directory until an admin verifies them.
// Accounts without a verification status predate the check and stay visible.
export const hiddenOwnerIds = async () =>
  (await User.find({ "verification.status": { $in: ["pending", "rejected"] } }).select("_id")).map((u) => u._id);

export const isHiddenOwner = (owner) =>
  ["pending", "rejected"].includes(owner?.verification?.status);

// The fields of an NGO that public responses may include (never idProof or donors).
export const PUBLIC_NGO_FIELDS = "name email description address category contactNo logo";

// The public fields of an NGO's owner that listings may show.
export const PUBLIC_OWNER_FIELDS = "fullName username darpanId verification.status";
