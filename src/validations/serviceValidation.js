export const validateService = (data) => {
  const errors = {};

  if (typeof data.title !== "string" || !data.title.trim()) {
    errors.title = "Service title is required";
  } else if (data.title.trim().length > 200) {
    errors.title = "Service title must be 200 characters or fewer";
  }

  if (data.originalPrice !== undefined && data.originalPrice !== "") {
    const originalPrice = Number(data.originalPrice);

    if (Number.isNaN(originalPrice) || originalPrice < 0) {
      errors.originalPrice = "Original price must be a valid positive number";
    }
  }

  if (data.offerPrice !== undefined && data.offerPrice !== "") {
    const offerPrice = Number(data.offerPrice);

    if (Number.isNaN(offerPrice) || offerPrice < 0) {
      errors.offerPrice = "Offer price must be a valid positive number";
    }
  }

  if (
    data.originalPrice !== undefined &&
    data.originalPrice !== "" &&
    data.offerPrice !== undefined &&
    data.offerPrice !== ""
  ) {
    const originalPrice = Number(data.originalPrice);
    const offerPrice = Number(data.offerPrice);

    if (
      !Number.isNaN(originalPrice) &&
      !Number.isNaN(offerPrice) &&
      offerPrice > originalPrice
    ) {
      errors.offerPrice =
        "Offer price cannot be greater than original price";
    }
  }

  return errors;
};
