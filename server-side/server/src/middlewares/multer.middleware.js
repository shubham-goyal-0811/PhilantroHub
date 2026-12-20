import multer from "multer";
import { ApiError } from "../utils/ApiError.js";

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, "./public/temp")
    },
    // Unique names: two uploads with the same original name (e.g. idProof and
    // avatar both called "image.jpg") used to overwrite each other.
    filename: function (_, file, cb) {
      const safe = file.originalname.replace(/[^\w.-]/g, "_").slice(-80)
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`)
    }
})

export const upload = multer ({
    storage,
    limits : { fileSize : 5 * 1024 * 1024 }, // the signup form promises 5 MB
    // Photos and PDFs only. SVG is excluded because it can carry scripts.
    fileFilter : (_req, file, cb) => {
        const ok = file.mimetype === "application/pdf"
            || (file.mimetype.startsWith("image/") && file.mimetype !== "image/svg+xml");
        ok ? cb(null, true) : cb(new ApiError(400, "Please upload a photo or a PDF"));
    },
})