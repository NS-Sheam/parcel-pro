import { z } from 'zod';
import type { InputValidator, ValidationResult } from '../middlewares/validateRequest';

export const zodAdapter = <T extends z.ZodType>(schema: T): InputValidator<z.infer<T>> => {
  return async (input): Promise<ValidationResult<z.infer<T>>> => {
    const result = await schema.safeParseAsync(input);

    if (!result.success) {
      return {
        success: false,
        details: result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      };
    }

    return {
      success: true,
      data: result.data,
    };
  };
};
