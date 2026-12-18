import { User } from '../models/user.model.js';
import { ApiError } from '../utils/ApiError.js';
import { uploadOnCloudinary, uploadPrivateDocument } from '../utils/cloudinary.js';
import { asyncHandler } from '../utils/AsyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import jwt from 'jsonwebtoken';
import fs from 'fs';

const generateAccessandRfreshToken = async (userId)=>{  
    try{
        const user = await User.findById(userId)
        const accessToken = user.generateAccessToken()
        const refreshToken = user.generateRefreshToken()

        user.refreshToken = refreshToken;
        await user.save({validateBeforeSave: false})

        return {accessToken,refreshToken};
    }
    catch (error){
        throw new ApiError(500, "Something Went Wrong while generating access and refresh token");
    }
}



const registerUser = asyncHandler(async (req,res) =>{
    const {fullName,email,username,confirmpassword,password,mobileNo,role} = req.body;
    // NGO Darpan unique ID: two-letter state code / year / serial, e.g. DL/2017/0123456.
    const darpanId = String(req.body.darpanId || "").toUpperCase().replace(/\s+/g, "");
    // Collect every temp upload so each early exit can clean up after itself.
    const tempFiles = ["idProof","avatar","NGODOC"]
        .map((f) => req.files?.[f]?.[0]?.path)
        .filter(Boolean);
    const fail = (status, message) => {
        tempFiles.forEach((p) => fs.existsSync(p) && fs.unlinkSync(p));
        throw new ApiError(status, message);
    };

    // (The old .some() callback had no return, so this check never fired.)
    if(
        [fullName,email,username,password,confirmpassword,role,mobileNo].some(
            (field) => typeof field !== "string" || field.trim() === ""
        )
    )
    {
        fail(400,"All fields are required");
    }

    if(confirmpassword !== password){
        fail(400,"Password and confirm password should match");
    }

    // Admin accounts cannot be created through public registration.
    // Only "User" and "NGO" may self-register; admins are provisioned via
    // the create-admin script or promoted by an existing admin.
    if(!["User","NGO"].includes(role)){
        fail(400,"Invalid role. Allowed roles are 'User' or 'NGO'");
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        fail(400, "Invalid email format");
    }

    // Indian mobile numbers start with 6, 7, 8 or 9.
    const pattern = /^[6-9]\d{9}$/;
    if(!pattern.test(mobileNo)){
        fail(400,"Please enter a valid mobile number");
    }

    const isNgo = role === "NGO";
    if (isNgo && !/^[A-Z]{2}\/\d{4}\/\d{6,8}$/.test(darpanId)) {
        fail(400, "Please enter a valid NGO Darpan ID, like DL/2017/0123456");
    }

    const idProofLocalPath = req.files?.idProof?.[0]?.path;
    const ngoDocLocalPath = req.files?.NGODOC?.[0]?.path;
    let avatarLocalPath;
    if(req.files && Array.isArray(req.files.avatar) && req.files.avatar.length > 0){
        avatarLocalPath = req.files.avatar[0].path;
    }

    // ID proof and the registration certificate are required for NGO accounts only.
    if(isNgo && !idProofLocalPath){
        fail(400,"ID Proof document is required");
    }
    if(isNgo && !ngoDocLocalPath){
        fail(400,"NGO registration certificate is required");
    }

    const existUser = await User.findOne({
        $or:[{username: username.toLowerCase()} , {email: email.toLowerCase()}, {mobileNo}]
    });
    if(existUser){
        fail(409,"User with this email or Username or Mobile Number already exists");
    }
    if(isNgo && await User.exists({ darpanId })){
        fail(409,"An account with this NGO Darpan ID already exists");
    }
    // Donors don't send the certificate; drop a stray one rather than keep it.
    if(!isNgo && ngoDocLocalPath && fs.existsSync(ngoDocLocalPath)) fs.unlinkSync(ngoDocLocalPath);

    
    const idProof = await uploadPrivateDocument(idProofLocalPath);
    const avatar = await uploadOnCloudinary(avatarLocalPath);
    const ngoDocument = isNgo ? await uploadPrivateDocument(ngoDocLocalPath) : null;

    if(idProofLocalPath && !idProof){
        throw new ApiError(500,"Something went wrong while Uploading the idProof");
    }
    if(isNgo && !ngoDocument){
        throw new ApiError(500,"Something went wrong while uploading the NGO registration certificate");
    }

    const user = await User.create({
        fullName,
        idProof : idProof || undefined,
        avatar : avatar?.url || "",
        email,
        password,
        username : username.toLowerCase(),
        mobileNo,
        role,
        ...(isNgo ? {
            darpanId,
            ngoDocument,
            verification : { status : "pending" },
        } : {}),
    })

    const userCreated = await User.findById(user._id).select(
        "-password -refreshToken"
    )

    if(!userCreated){
        throw new ApiError(500,"Something went wrong while registring the user");
    }

    console.log("registration done");
    return res.status(201).json(
        new ApiResponse(201,userCreated,"user Created succesfully")
    )

})

const loginUser = asyncHandler(async (req,res)=>{
    const {username,email,mobileNo,password} = req.body;

    if(!username && !email && !mobileNo){
        throw new ApiError(400,"Kindly Fill Atleast one of the given fields");
    }
    // Objects here would be read as MongoDB operators, e.g. {"$ne": null}.
    if([username,email,mobileNo].some((v) => v !== undefined && typeof v !== "string") || typeof password !== "string"){
        throw new ApiError(400,"Invalid login details");
    }
    
    const user = await User.findOne({
        $or: [{username},{email},{mobileNo}]
    })

    if(!user){
        throw new ApiError(404,"User does not exist");
    }

    const isPassValid = await user.isPasswordCorrect(password);
    if(!isPassValid){
        throw new ApiError(401,"Invalid Password");
    }

    // if(role !== user.role){
    //     throw new ApiError(401,"No User found ");
    // }

    const {accessToken,refreshToken} = await generateAccessandRfreshToken(user._id);
    user.refreshToken = refreshToken;
    const loggedInUser = await User.findById(user._id).select("-password -refreshToken");


    const options = {
        httpOnly : true,
        secure : true,
    }

    return res.status(200).cookie("accessToken",accessToken,options).cookie("refreshToken",refreshToken,options)
    .cookie("avatar",user.avatar,options)
    .json(
        new ApiResponse(200,{
            user : loggedInUser,accessToken,refreshToken
        },
        "User Logged In Successfully"
    )
    )
})

// GET /api/v1/users/team-contact: where donors send offers of help (the first admin's email).
const getTeamContact = asyncHandler(async (_req,res)=>{
    const admin = await User.findOne({ role : "Admin" }).sort({ _id : 1 }).select("email");
    return res.status(200).json(new ApiResponse(200,{ email : admin?.email || null },"Team contact"));
})

const logoutUser = asyncHandler(async (req,res)=>{
    await User.findByIdAndUpdate(
        req.user._id,
        {
            // $set to undefined is dropped by Mongoose, which left the refresh token valid.
            $unset:{
                refreshToken : 1
            }
        },
        {
            new : true
        }
    )
    const options = {
        httpOnly : true,
        secure : true,  
    }

    return res.status(200)
    .clearCookie("accessToken",options)
    .clearCookie("refreshToken",options)
    .clearCookie("avatar",options)
    .json(new ApiResponse(200,"User logged out"))
})

const refreshAccessToken = asyncHandler (async(req,res)=>{
    const incomingRequestToken = req.cookies.refreshToken || req.body.refreshToken;
    if(!incomingRequestToken){
        throw new ApiError(401,"Unauthorized request");
    }

    try {
        const decodedToken = jwt.verify(incomingRequestToken,process.env.REFRESH_TOKEN_SECRET);
        const user = await User.findById(decodedToken?._id);
        if(!user){
            throw new ApiError(401,"Invalid refresh token");
        }
    
        if(incomingRequestToken !== user?.refreshToken){
            throw new ApiError(401,"Refresh token is expired or used");
        }
    
        const options = {
            httpOnly : true,
            secure : true
        }
    
        const {accessToken, refreshToken : newRefreshToken } = await generateAccessandRfreshToken(user._id);

        return res.status(200)
        .cookie("accessToken",accessToken,options)
        .cookie("refreshToken",newRefreshToken,options)
        .json(
            new ApiResponse(
                200,
                {
                    accessToken,refreshToken : newRefreshToken
                },
                "Access token refreshed succesfully"
            )
        )
    } catch (error) {
        console.error("Error verifying token:", error);
        throw new ApiError(401,error?.message || "Invalid refresh token")
    }
})

const changeCurrentPassword = asyncHandler(async(req,res)=>{
    const {oldPassword, newPassword} = req.body
    const user = await User.findById(req.user?._id);
    const isPassCorrect = await user.isPasswordCorrect(oldPassword);

    if(!isPassCorrect){
        throw new ApiError(400,"Invalid Password");
    }

    user.password = newPassword;
    await user.save({validateBeforeSave : false});

    return res.status(200).json(
        new ApiResponse(200,{},"Password Updation Successfull")
    )
})

const getCurrentUser = asyncHandler (async(req,res)=>{
    return res.status(200).json(new ApiResponse(200,req.user,"User fetched succesfully"));
})

const updateAccountDetails = asyncHandler (async(req,res)=>{
    const {username,fullName,email,mobileNo } = req.body;

    if(!username && !email && !mobileNo && !fullName){
        throw new ApiError(400,"At least one field is mandatory to update");
    }
    const user = await User.findByIdAndUpdate(req.user?._id,
        {
            $set:{
                fullName,
                username,
                email,
                mobileNo
            }
        },{new : true}// with this The method returns the document after the update has been applied. This is useful when you want to immediately work with the updated document.
    ).select("-password -refreshToken")
    

    return res.status(200).json(new ApiResponse(200,user,"Account Updated succesfully"));
})
const changeIdproof = asyncHandler(async (req,res)=>{
    const proofLocalPath = req.file?.path;
    if(!proofLocalPath){
        throw new ApiError(400,"Please upload the new Proof");
    }
    const proof = await uploadPrivateDocument(proofLocalPath);
    if(!proof){
        throw new ApiError(500,"Something went wrong while updating the proof");
    }
    await User.findByIdAndUpdate(req.user?._id,
        {
            $set:{
                idProof : proof
            }
        },
        {new : true}
    ).select("-password -refreshToken");

    return res.status(200).json(new ApiResponse(200,{},"IDProof Updated successfully"))
})

const changeAvatar = asyncHandler(async(req,res)=>{
    const avatarLocalPath = req.file?.path;

    if(!avatarLocalPath){
        throw new ApiError(400,"Avatar file is missing");
    }

    const avatar = await uploadOnCloudinary(avatarLocalPath);

    if(!avatar?.url){
        throw new ApiError(400,"Error in uploading image on cloudinary");
    }

    await User.findByIdAndUpdate(req.user?._id,
        {
            $set : {
                avatar : avatar.url
            }
        },
        {new : true}
    ).select("-password -refreshToken");

    return res.status(200).json(new ApiResponse(200,avatar,"Avatar updated succesfully"));
})

export {
    getTeamContact,
    registerUser,
    loginUser,
    logoutUser,
    refreshAccessToken,
    changeCurrentPassword,
    getCurrentUser,
    updateAccountDetails,
    changeIdproof,
    changeAvatar
}