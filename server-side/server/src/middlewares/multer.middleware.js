import multer from "multer";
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
})