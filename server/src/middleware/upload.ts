import multer from "multer";
import { MAX_FILE_SIZE, validateFileMetadata } from "../services/importService";
import { AppError } from "./errors";

export const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (_req, file, callback) => {
    try {
      validateFileMetadata({ originalname: file.originalname, mimetype: file.mimetype, size: 1 });
      callback(null, true);
    } catch (error) {
      callback(
        error instanceof AppError
          ? error
          : new AppError(400, "UPLOAD_ERROR", "The file could not be uploaded."),
      );
    }
  },
});
