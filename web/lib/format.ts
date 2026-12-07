const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const DATE_FORMATTER = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

const asDate = (value: string | Date | null | undefined): Date | null => {
  if (!value) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDateTime = (value: string | Date | null | undefined): string => {
  const date = asDate(value);
  return date ? DATE_TIME_FORMATTER.format(date) : "Not available";
};

export const formatDate = (value: string | Date | null | undefined): string => {
  const date = asDate(value);
  return date ? DATE_FORMATTER.format(date) : "Not available";
};

export const formatPhone = (value: string | null | undefined): string => {
  if (!value) {
    return "Not provided";
  }
  return value.startsWith("+88") ? value.slice(3) : value;
};

export const getInitials = (name: string): string => {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length === 0) {
    return "?";
  }

  return parts.map((part) => part.charAt(0).toUpperCase()).join("");
};
