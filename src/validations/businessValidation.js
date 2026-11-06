import validator from "validator";
export const BUSINESS_NATURES = [
  "service",
  "product",
  "manufacturing",
  "trading",
  "retail",
  "wholesale",
  "consulting",
  "other",
];
export const BUSINESS_CATEGORIES = [
  "education",
  "technology",
  "healthcare",
  "finance",
  "retail",
  "food",
  "real-estate",
  "travel",
  "professional-services",
  "other",
];
const BUSINESS_UPDATE_FIELDS = [
  "businessName",
  "businessUserName",
  "description",
  "natureOfBusiness",
  "category",
  "email",
  "phone",
  "website",
  "address",
  "city",
  "state",
  "pincode",
  "country",
  "twitter",
  "instagram",
  "youtube",
  "facebook",
];
const OPTIONAL_URL_FIELDS = [
  "website",
  "twitter",
  "instagram",
  "youtube",
  "facebook",
];
const REQUIRED_CREATE_FIELDS = [
  "businessName",
  "businessUserName",
  "description",
  "natureOfBusiness",
  "category",
  "email",
  "phone",
  "address",
  "city",
  "state",
  "pincode",
];
const BUSINESS_USERNAME_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;
const ALLOWED_LOGO_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_LOGO_SIZE = 10 * 1024 * 1024;
const hasOwn = (data, field) =>
  Object.prototype.hasOwnProperty.call(data, field);
const isPlainObject = (data) =>
  data !== null && typeof data === "object" && !Array.isArray(data);
const getTrimmedString = (value) =>
  typeof value === "string" ? value.trim() : "";
const isValidHttpUrl = (value) =>
  validator.isURL(value, {
    protocols: ["http", "https"],
    require_protocol: true,
    require_host: true,
    allow_underscores: false,
  });
const addTextError = (errors, field, value, label, minLength, maxLength) => {
  const text = getTrimmedString(value);
  if (!text) {
    errors[field] = `${label} is required`;
  } else if (text.length < minLength || text.length > maxLength) {
    errors[field] = `${label} must be between ${minLength} and ${maxLength} characters`;
  }
};
const validateLogo = (file, errors) => {
  if (!file) {
    return;
  }
  if (!ALLOWED_LOGO_TYPES.includes(file.mimetype)) {
    errors.logo = "Logo must be a JPG, JPEG, PNG, or WEBP image";
  } else if (file.size > MAX_LOGO_SIZE) {
    errors.logo = "Logo must be 10 MB or smaller";
  }
};
const validateBusinessFields = (data, errors, isCreate) => {
  const shouldValidate = (field) => isCreate || hasOwn(data, field);
  const isRequired = (field) => isCreate && REQUIRED_CREATE_FIELDS.includes(field);
  if (shouldValidate("businessName")) {
    addTextError(errors, "businessName", data.businessName, "Business name", 2, 100);
  }
  if (shouldValidate("businessUserName")) {
    const businessUserName = getTrimmedString(data.businessUserName);
    if (!businessUserName) {
      errors.businessUserName = isRequired("businessUserName")
        ? "Business username is required"
        : "Business username cannot be empty";
    } else if (
      businessUserName.length < 3 ||
      businessUserName.length > 50 ||
      !BUSINESS_USERNAME_PATTERN.test(businessUserName)
    ) {
      errors.businessUserName =
        "Business username must be 3-50 lowercase letters, numbers, hyphens, or underscores";
    }
  }
  if (shouldValidate("description")) {
    addTextError(
      errors,
      "description",
      data.description,
      "Business description",
      1,
      500
    );
  }
  if (shouldValidate("natureOfBusiness")) {
    const nature = getTrimmedString(data.natureOfBusiness);
    if (!nature) {
      errors.natureOfBusiness = isRequired("natureOfBusiness")
        ? "Nature of business is required"
        : "Nature of business cannot be empty";
    } else if (nature && !BUSINESS_NATURES.includes(nature)) {
      errors.natureOfBusiness = "Select a valid nature of business";
    }
  }
  if (shouldValidate("category")) {
    const category = getTrimmedString(data.category);
    if (!category) {
      errors.category = isRequired("category")
        ? "Business category is required"
        : "Business category cannot be empty";
    } else if (category && !BUSINESS_CATEGORIES.includes(category)) {
      errors.category = "Select a valid business category";
    }
  }
  if (shouldValidate("email")) {
    const email = getTrimmedString(data.email);
    if (!email) {
      errors.email = isRequired("email")
        ? "Business email is required"
        : "Business email cannot be empty";
    } else if (email && (email.length > 254 || !validator.isEmail(email))) {
      errors.email = "Enter a valid business email address";
    }
  }
  if (shouldValidate("phone")) {
    const phone = getTrimmedString(data.phone);
    if (!phone) {
      errors.phone = isRequired("phone")
        ? "Business phone number is required"
        : "Business phone number cannot be empty";
    } else if (phone && !/^[6-9]\d{9}$/.test(phone)) {
      errors.phone = "Enter a valid 10-digit Indian mobile number";
    }
  }
  if (shouldValidate("address")) {
    addTextError(errors, "address", data.address, "Business address", 5, 500);
  }
  if (shouldValidate("city")) {
    addTextError(errors, "city", data.city, "City", 2, 100);
  }
  if (shouldValidate("state")) {
    addTextError(errors, "state", data.state, "State", 2, 100);
  }
  if (shouldValidate("pincode")) {
    const pincode = getTrimmedString(data.pincode);
    if (!pincode) {
      errors.pincode = isRequired("pincode")
        ? "Pincode is required"
        : "Pincode cannot be empty";
    } else if (pincode && !/^\d{6}$/.test(pincode)) {
      errors.pincode = "Pincode must contain exactly 6 digits";
    }
  }
  if (shouldValidate("country")) {
    const country = getTrimmedString(data.country);
    if (!country || country !== "India") {
      errors.country = "Country must be India";
    }
  }
  for (const field of OPTIONAL_URL_FIELDS) {
    if (!shouldValidate(field)) {
      continue;
    }
    const value = getTrimmedString(data[field]);
    if (value && !isValidHttpUrl(value)) {
      const label = field === "website" ? "Website" : field[0].toUpperCase() + field.slice(1);
      errors[field] = `${label} must be a valid http:// or https:// URL`;
    }
  }
};
export const normalizeBusinessData = (data = {}) => {
  const normalizedData = {};
  for (const [field, value] of Object.entries(data)) {
    if (typeof value !== "string") {
      normalizedData[field] = value;
      continue;
    }
    const trimmedValue = value.trim();
    normalizedData[field] = OPTIONAL_URL_FIELDS.includes(field) && !trimmedValue
      ? null
      : trimmedValue;
  }
  return normalizedData;
};
export const validateBusinessCreate = (data, file) => {
  const errors = {};
  if (!isPlainObject(data)) {
    errors.body = "Request body is required";
  } else {
    validateBusinessFields(data, errors, true);
    validateLogo(file, errors);
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};
export const validateBusinessUpdate = (data, file) => {
  const errors = {};
  const body = data === undefined ? {} : data;
  if (!isPlainObject(body)) {
    errors.body = "Request body must be an object";
  } else if (!file && !BUSINESS_UPDATE_FIELDS.some((field) => hasOwn(body, field))) {
    errors.body = "Provide at least one business field or a logo";
  } else {
    validateBusinessFields(body, errors, false);
    validateLogo(file, errors);
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};
