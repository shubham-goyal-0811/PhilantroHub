import fs from "fs";
import mongoose from "mongoose";
import multer from "multer";
import { ApiError } from "../utils/ApiError.js";

// Turn known library errors into an ApiError with a message people can read.
const toApiError = (err) => {
  if (err instanceof ApiError) return err;
  if (err instanceof mongoose.Error.ValidationError) {
    return new ApiError(400, Object.values(err.errors)[0]?.message || "Invalid data");
  }
  if (err instanceof mongoose.Error.CastError) {
    return new ApiError(400, `Invalid ${err.path === "_id" ? "id" : err.path}`);
  }
  if (err instanceof multer.MulterError) return new ApiError(400, err.message);
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "value";
    return new ApiError(409, `This ${field} is already in use`);
  }
  // Errors from express itself, e.g. malformed JSON or a body that is too large.
  if (err?.expose && err.status) return new ApiError(err.status, err.message);
  return null;
};

export const notFound = (req, _res, next) => next(new ApiError(404, "Route not found"));

// Must be registered last. Express recognises error handlers by their four arguments.
export const errorHandler = (err, req, res, next) => {
  // A rejected request must not leave uploaded documents behind in public/temp.
  const uploads = [req.file, ...Object.values(req.files || {}).flat()];
  uploads.forEach((f) => f?.path && fs.rmSync(f.path, { force: true }));

  if (res.headersSent) return next(err);

  const known = toApiError(err);
  if (!known) console.error(err);
  // Unexpected errors can contain internals, so the client gets a generic message.
  const { statusCode, message } = known || { statusCode: 500, message: "Something went wrong" };
  return res.status(statusCode).json({ statusCode, data: null, message, success: false });
};
