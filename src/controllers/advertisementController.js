import {
  createAdvertisement,
  getAdvertisementsByBusiness,
  getPublicAdvertisementsByBusiness,
  getAdvertisementById,
  deleteAdvertisement,
  updateAdvertisement,
} from "../services/advertisementService.js";

export const getPublicAdvertisementsController = async (req, res, next) => {
  try {
    const advertisements = await getPublicAdvertisementsByBusiness(req.params.businessId);
    return res.status(200).json({ success: true, data: advertisements });
  } catch (error) {
    next(error);
  }
};

export const createAdvertisementController =
  async (req, res, next) => {
    try {
      const { businessId } = req.params;

      const advertisement =
        await createAdvertisement({
          userId: req.userId,
          businessId,
          data: req.body,
          file: req.file
        });

      return res.status(201).json({
        success: true,
        message:
          "Advertisement created successfully.",
        data: advertisement,
      });
    } catch (error) {
      next(error);
    }
  };

export const getAdvertisementsController =
  async (req, res, next) => {
    try {
      const { businessId } = req.params;

      const advertisements =
        await getAdvertisementsByBusiness({
          userId: req.userId,
          businessId,
        });

      return res.status(200).json({
        success: true,
        data: advertisements,
      });
    } catch (error) {
      next(error);
    }
  };

export const getAdvertisementController =
  async (req, res, next) => {
    try {
      const {
        businessId,
        advertisementId,
      } = req.params;

      const advertisement =
        await getAdvertisementById({
          userId: req.userId,
          businessId,
          advertisementId,
        });

      return res.status(200).json({
        success: true,
        data: advertisement,
      });
    } catch (error) {
      next(error);
    }
  };

  export const updateAdvertisementController = async (req, res, next) => {
  try {
    const { businessId, advertisementId } = req.params;

    const advertisement = await updateAdvertisement({
      userId: req.userId,
      businessId,
      advertisementId,
      data: req.body,
      file: req.file,
    });

    return res.status(200).json({
      success: true,
      message: "Advertisement updated successfully.",
      data: advertisement,
    });
  } catch (error) {
    next(error);
  }
}

export const deleteAdvertisementController = async (req, res, next) => {
  try {
    const { businessId, advertisementId } = req.params;

    await deleteAdvertisement({
      userId: req.userId,
      businessId,
      advertisementId,
    });

    return res.status(200).json({
      success: true,
      message: "Advertisement deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};