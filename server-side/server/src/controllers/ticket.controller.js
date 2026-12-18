import { Ngo } from "../models/ngo.model.js";
import { Ticket } from "../models/raise.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/AsyncHandler.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { hiddenOwnerIds, isHiddenOwner, PUBLIC_NGO_FIELDS } from "../utils/visibility.js";

export const postTicket = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user?._id);
  if (user.role !== "NGO") {
    throw new ApiError(401, "Unauthorized request to raise money");
  }

  const ngoId = req.params?.id;
  const ngo = await Ngo.findById(ngoId);
  if (!ngo) {
    throw new ApiError(404, "No NGO found with given ID");
  }

  if (!ngo.createdBy?.equals(user._id)) {
    throw new ApiError(403, "You can only raise tickets for your own NGO");
  }

  const { amount, cause } = req.body;
  if (!amount || !cause) {
    throw new ApiError(400, "Amount and cause are mandatory");
  }
  const application = await Ticket.create({
    ngo: ngoId,
    amount,
    cause,
  });
  if (!application) {
    throw new ApiError(
      500,
      "Something went wrong while registering a raise request"
    );
  }
  await Ngo.updateOne({ _id: ngoId }, { $push: { raise: application._id } });

  return res
    .status(201)
    .json(new ApiResponse(201, application, "Ticket Raised successfully"));
});

export const getAllTicket = asyncHandler(async (req, res) => {
  const keyword = escapeRegex(req.query.keyword);
  const query = {
    $or: [
      { amount: { $regex: keyword, $options: "i" } },
      {
        cause: { $regex: keyword, $options: "i" },
      },
    ],
  };
  const hiddenNgos = await Ngo.find({ createdBy: { $in: await hiddenOwnerIds() } }).select("_id");
  query.ngo = { $nin: hiddenNgos.map((n) => n._id) };
  const donations = await Ticket.find(query)
    .populate({ path: "ngo", select: PUBLIC_NGO_FIELDS })
    .select("-donor")
    .sort({ createdAt: -1 });

  if (!donations) {
    throw new ApiError(404, "No NGO has raised a donation ticket");
  }

  return res.status(200).json(new ApiResponse(200, donations, "data fetched"));
});

export const getTicketbyNgo = asyncHandler(async (req, res) => {

  const ngoId = req.params?.id;
  const ngo = await Ngo.findById(ngoId).populate({ path: "createdBy", select: "verification.status" });
  if (!ngo || isHiddenOwner(ngo.createdBy)) {
    throw new ApiError(404, "No NGO found with given ID");
  }

  const tickets = await Ticket.find({ ngo: ngoId })
    .populate({ path: "ngo", select: PUBLIC_NGO_FIELDS })
    .select("-donor")
    .sort({ createdAt: -1 });

  if (!tickets) {
    throw new ApiError(404, "No Ticket raised found by the specified ngo");
  }
  return res
    .status(200)
    .json(new ApiResponse(200, tickets, "Tickets found succesfully"));
});

export const getTicketbyId = asyncHandler(async (req, res) => {
  const ticketId = req.params?.id;
  const tickets = await Ticket.findById(ticketId)
    .populate({ path: "ngo", select: PUBLIC_NGO_FIELDS })
    .select("-donor");
  const owningNgo = tickets?.ngo
    ? await Ngo.findById(tickets.ngo._id).populate({ path: "createdBy", select: "verification.status" })
    : null;

  if (!owningNgo || isHiddenOwner(owningNgo.createdBy)) {
    throw new ApiError(404, "No tickets found with the specified id");
  }
  return res.status(200).json(new ApiResponse(200, tickets, 'Tickets found succesfully'));
});


export const updateTicket = asyncHandler(async (req, res) => {
  const id = req.params?.id;
  if (!id) {
    throw new ApiError(400, "id is not specified");
  }
  const { amount, cause } = req.body;
  if (!amount && !cause) {
    throw new ApiError(400, "Please specify something to be changed")
  }
  const ticket = await Ticket.findById(id).select("-donor");
  if (!ticket) {
    throw new ApiError(404, "Ticket not found");
  }
  if (!(await Ngo.exists({ _id: ticket.ngo, createdBy: req.user._id }))) {
    throw new ApiError(403, "You can only edit your own NGO's tickets");
  }
  if (amount) ticket.amount = amount;
  if (cause) ticket.cause = cause;
  await ticket.save();
  return res.status(200).json(new ApiResponse(200, ticket, "data updated succesfully"));
})
