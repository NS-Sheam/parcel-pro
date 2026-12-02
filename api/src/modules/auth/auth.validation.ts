import { ErrorDetail } from '../../utils/AppError';
import { ValidationResult } from '../../middlewares/validateRequest';

export interface UpdateMeInput {
  name?: string;
  phone?: string | null;
  image?: string | null;
}

const ALLOWED_KEYS = new Set(['name', 'phone', 'image']);
const BD_PHONE_REGEX = /^(?:\+?88)?(01[3-9]\d{8})$/;
const IMGBB_ALLOWED_HOSTS = new Set(['i.ibb.co', 'ibb.co', 'i.ibb.co.com']);

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const normalizeBdPhone = (raw: string): string | null => {
  const trimmed = raw.trim();
  const match = BD_PHONE_REGEX.exec(trimmed);
  if (!match) {
    return null;
  }
  return `+88${match[1]}`;
};

const isValidImgbbUrl = (raw: string): boolean => {
  if (raw.length > 500) {
    return false;
  }
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && IMGBB_ALLOWED_HOSTS.has(url.hostname.toLowerCase());
  } catch {
    return false;
  }
};

/**
 * Validates PATCH /api/v1/auth/me payload using strict field allow-listing.
 */
export const validateUpdateMeBody = (input: unknown): ValidationResult<UpdateMeInput> => {
  if (!isPlainObject(input)) {
    return {
      success: false,
      details: [{ field: 'body', message: 'Request body must be a JSON object' }],
    };
  }

  const details: ErrorDetail[] = [];
  const data: UpdateMeInput = {};

  for (const key of Object.keys(input)) {
    if (!ALLOWED_KEYS.has(key)) {
      details.push({
        field: key,
        message: `Field "${key}" is not allowed to be modified here`,
      });
    }
  }

  if ('name' in input) {
    if (typeof input.name !== 'string') {
      details.push({ field: 'name', message: 'Name must be a string' });
    } else {
      const trimmed = input.name.trim();
      if (trimmed.length < 2 || trimmed.length > 100) {
        details.push({ field: 'name', message: 'Name must be between 2 and 100 characters' });
      } else {
        data.name = trimmed;
      }
    }
  }

  if ('phone' in input) {
    if (input.phone === null) {
      data.phone = null;
    } else if (typeof input.phone !== 'string') {
      details.push({ field: 'phone', message: 'Phone must be a string or null' });
    } else {
      const normalized = normalizeBdPhone(input.phone);
      if (!normalized) {
        details.push({
          field: 'phone',
          message: 'Phone must be a valid Bangladesh mobile number (e.g. 017XXXXXXXX)',
        });
      } else {
        data.phone = normalized;
      }
    }
  }

  if ('image' in input) {
    if (input.image === null) {
      data.image = null;
    } else if (typeof input.image !== 'string') {
      details.push({ field: 'image', message: 'Image must be an HTTPS ImgBB URL or null' });
    } else {
      const trimmed = input.image.trim();
      if (!isValidImgbbUrl(trimmed)) {
        details.push({
          field: 'image',
          message: 'Image must be a valid HTTPS ImgBB URL (i.ibb.co or ibb.co)',
        });
      } else {
        data.image = trimmed;
      }
    }
  }

  if (details.length === 0 && Object.keys(data).length === 0) {
    details.push({
      field: 'body',
      message: 'At least one of name, phone, or image must be provided',
    });
  }

  if (details.length > 0) {
    return { success: false, details };
  }

  return { success: true, data };
};
