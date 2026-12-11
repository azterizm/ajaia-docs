import type { ErrorRequestHandler, RequestHandler } from "express";
import multer from "multer";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (_req, res) => {
  res
    .status(404)
    .json({ error: { code: "NOT_FOUND", message: "The requested resource was not found." } });
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the provided fields and try again.",
        details: error.flatten(),
      },
    });
    return;
  }
  if (error instanceof multer.MulterError) {
    const oversized = error.code === "LIMIT_FILE_SIZE";
    res.status(oversized ? 413 : 400).json({
      error: {
        code: oversized ? "FILE_TOO_LARGE" : "UPLOAD_ERROR",
        message: oversized
          ? "File is too large. Choose a file up to 2 MB."
          : "The file could not be uploaded.",
      },
    });
    return;
  }
  console.error(error);
  res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." },
  });
};
