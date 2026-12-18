import { v2 as cloudinary } from 'cloudinary';
import fs from "fs";
import dotenv from "dotenv";
dotenv.config();



// Configuration
cloudinary.config({ 
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
    api_key: process.env.CLOUDINARY_CLOUD_APIKEY, 
    api_secret: process.env.CLOUDINARY_CLOUD_APISECRET 
});

const uploadOnCloudinary = async (localFilePath) =>{
    try{
        if(!localFilePath)  return null;
        //upload file on cloudinary
        console.log("in cloud ",localFilePath);
        const response = await cloudinary.uploader.upload(localFilePath,{resource_type :"auto"})
        //file has been uploaded successfully
        // console.log("File Uploaded on cloudinary ",response?.url);
        fs.unlinkSync(localFilePath);
        return response;
    }
    catch(error){
        console.log(error);
        fs.unlinkSync(localFilePath);//remove the locally saved temporary file as the upload operation failed
        return null;
        
    }

}

// ID proofs and registration certificates. They are stored as "authenticated"
// assets, which have no public URL. The returned reference is what goes in the
// database; signedDocumentUrl() turns it into a link that expires.
const PRIVATE_PREFIX = "private:";

const uploadPrivateDocument = async (localFilePath) =>{
    if(!localFilePath)  return null;
    try{
        const { public_id, resource_type, format } = await cloudinary.uploader.upload(localFilePath,{
            resource_type : "auto",
            type : "authenticated",
        });
        return PRIVATE_PREFIX + JSON.stringify({ public_id, resource_type, format });
    }
    catch(error){
        console.error("Private document upload failed:", error?.message || error);
        return null;
    }
    finally{
        fs.rmSync(localFilePath,{ force : true });
    }
}

const DOCUMENT_LINK_SECONDS = 60 * 60;

// Documents uploaded before private storage are plain URLs and pass through.
const signedDocumentUrl = (stored) =>{
    if(!stored?.startsWith(PRIVATE_PREFIX))  return stored;
    const { public_id, resource_type, format } = JSON.parse(stored.slice(PRIVATE_PREFIX.length));
    return cloudinary.utils.private_download_url(public_id, format, {
        resource_type,
        type : "authenticated",
        expires_at : Math.floor(Date.now() / 1000) + DOCUMENT_LINK_SECONDS,
    });
}

export {uploadOnCloudinary, uploadPrivateDocument, signedDocumentUrl};