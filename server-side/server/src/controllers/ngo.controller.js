import { Ngo } from "../models/ngo.model.js";
import { ApiError } from "../utils/ApiError.js";
import { uploadOnCloudinary, uploadPrivateDocument } from "../utils/cloudinary.js";
import { asyncHandler } from "../utils/AsyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { User } from "../models/user.model.js";
import { hiddenOwnerIds, isHiddenOwner, PUBLIC_NGO_FIELDS, PUBLIC_OWNER_FIELDS } from "../utils/visibility.js";

// Indian mobile numbers start with 6, 7, 8 or 9.
const MOBILE = /^[6-9]\d{9}$/;

const registerNgo = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user?._id);
  if (user.role !== "NGO") {
    throw new ApiError(401, "Unauthorized");
  }
  const { name, email, description, address, category, contactNo } = req.body;

  if (!name || !email || !description || !address || !category || !contactNo) {
    throw new ApiError(400, "All Fields are required");
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new ApiError(400, "Invalid email format");
  }

  if (!MOBILE.test(contactNo)) {
    throw new ApiError(400, "Please enter a valid mobile number");
  }

  const ngoExist = await Ngo.findOne({
    $or: [{ email }, { name }],
  });

  if (ngoExist) {
    throw new ApiError(400, "NGO with same name or email already exists");
  }

  const idProofPath = req.files?.idProof?.[0]?.path;
  let logoPath;
  if (req.files && Array.isArray(req.files.logo) && req.files.logo.length > 0) {
    logoPath = req.files.logo[0].path;
  }

  // The certificate given at signup is the NGO's proof unless a new one is sent.
  if (!idProofPath && !user.ngoDocument) {
    throw new ApiError(400, "NGO Proof is required");
  }

  const idProof = idProofPath ? await uploadPrivateDocument(idProofPath) : user.ngoDocument;
  const logo = await uploadOnCloudinary(logoPath);

  if (!idProof) {
    throw new ApiError(
      500,
      "Something went wrong while uploading NGO proof on cloudinary"
    );
  }

  const ngo = await Ngo.create({
    name,
    email,
    description,
    address,
    category,
    contactNo,
    idProof,
    logo: logo?.url || "",
    createdBy: req.user._id,
  });

  const ngoCreated = await Ngo.findById(ngo._id).select("-idProof");
  if (!ngoCreated) {
    throw new ApiError(500, "Something went wrong");
  }
  return res
    .status(201)
    .json(new ApiResponse(201, ngoCreated, "Ngo Listed Successfully"));
});

const getAllNgo = asyncHandler(async (req, res) => {
  const keyword = escapeRegex(req.query.keyword);
  const query = {
    $or: [
      { name: { $regex: keyword, $options: "i" } },
      { description: { $regex: keyword, $options: "i" } },
    ],
    // NGOs whose account is awaiting (or failed) verification are not public.
    createdBy: { $nin: await hiddenOwnerIds() },
  };

  // Only the owner's public fields are exposed; the rest of the user document stays private.
  const ngos = await Ngo.find(query)
    .populate({ path: "createdBy", model: "User", select: PUBLIC_OWNER_FIELDS })
    .sort({ _id: -1 }) // newest first; NGOs have no createdAt, but ids are time-ordered
    .select(PUBLIC_NGO_FIELDS);
  return res
    .status(200)
    .json(new ApiResponse(200, ngos, "NGOs Fetched succesfully"));
});

const getNgobyId = asyncHandler(async (req, res) => {
  const ngoId = req.params?.id;
  if (!ngoId) {
    throw new ApiError(400, "Please enter the NGO to be searched");
  }
  const ngo = await Ngo.findById(ngoId)
    .populate({ path: "createdBy", model: "User", select: PUBLIC_OWNER_FIELDS })
    .select(PUBLIC_NGO_FIELDS);
  if (!ngo || isHiddenOwner(ngo.createdBy)) {
    throw new ApiError(404, "No Ngo found with the given criteria");
  }
  return res.status(200).json(new ApiResponse(200, ngo, "Ngo found"));
});

const getNgobyAdmin = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user?._id);
  if (user.role !== "NGO") {
    throw new ApiError(401, "Unauthorized request");
  }
  const ngos = await Ngo.find({ createdBy: user._id })
    .select("-idProof -donors")
    .populate({ path: "raise", select: "amount cause createdAt", options: { sort: { createdAt: -1 } } });
  if (!ngos) {
    throw new ApiError(404, "No NGO found listed by you");
  }
  return res.status(200).json(new ApiResponse(200, ngos, "Successfully found"));
});

const updateNgo = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user?._id);
  
  const id = req.params?.id;
  if (!id) {
    throw new ApiError(400, "No NGO ID found");
  }
  if(!user){
    throw new ApiError(401,"User not found");
  }
  if (user.role !== "NGO") {
    throw new ApiError(401, "Unauthorized");
  }
  const { description, address, category, contactNo } = req.body;
  let logoPath;
  if (req.files && Array.isArray(req.files.logo) && req.files.logo.length > 0) {
    logoPath = req.files.logo[0].path;
  }
  if (
    !description &&
    !address &&
    !category &&
    !contactNo &&
    !logoPath
  ) {
    throw new ApiError(400, "Add something to change");
  }

  const ngo = await Ngo.findById(id);
  if (!ngo) {
    throw new ApiError(404, "NGO not found");
  }
  if (!ngo.createdBy?.equals(user._id)) {
    throw new ApiError(403, "You can only edit your own NGO");
  }
  if (contactNo && !MOBILE.test(contactNo)) {
    throw new ApiError(400, "Please enter a valid mobile number");
  }
  if(description){
    ngo.description = description;
  }
  if(address){
    ngo.address = address;
  }
  if(category){
    ngo.category = category;
  }
  if(contactNo){
    ngo.contactNo = contactNo;
  }
  if(logoPath){
    const logo = await uploadOnCloudinary(logoPath);
    if (!logo) {
      throw new ApiError(500, "Something went wrong while updating the logo");
    }
    ngo.logo = logo.url;
  }
  await ngo.save();

  const { idProof, ...saved } = ngo.toObject();
  return res.status(200).json(new ApiResponse(200, saved, "Updation succesfull"));
});

export { registerNgo, getAllNgo, getNgobyId, getNgobyAdmin, updateNgo };
