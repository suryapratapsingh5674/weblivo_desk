export class ApiResponse {
  constructor(statusCode, data, message = 'Success', meta = undefined) {
    this.success = statusCode < 400;
    this.statusCode = statusCode;
    this.message = message;
    this.data = data;
    if (meta !== undefined) {
      this.meta = meta;
    }
  }
}

export function sendSuccess(res, statusCode, data, message = 'Success', meta = undefined) {
  return res.status(statusCode).json(new ApiResponse(statusCode, data, message, meta));
}
