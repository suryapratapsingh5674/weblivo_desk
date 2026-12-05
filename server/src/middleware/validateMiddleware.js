import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';

export function validate(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const formatted = err.errors.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        }));
        return next(new ApiError(400, formatted[0]?.message || 'Validation failed', formatted));
      }
      return next(err);
    }
  };
}
