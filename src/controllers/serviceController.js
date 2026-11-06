import {
  createService,
  getServices,
  getServiceById,
  updateService,
  deleteService,
} from "../services/serviceService.js";

export const createServiceController = async (req, res, next) => {
  /*
    #swagger.tags = ['Services']
    #swagger.summary = 'Create a service for a business you own'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object', required: ['title'],
            properties: {
              title: { type: 'string', example: 'Website maintenance' },
              description: { type: 'string', example: 'Monthly support and maintenance' },
              image: { type: 'string', format: 'uri' },
              originalPrice: { type: 'number', example: 4999 },
              offerPrice: { type: 'number', example: 3999 }
            }
          }
        }
      }
    }
    #swagger.responses[201] = { description: 'Service created successfully' }
    #swagger.responses[400] = { description: 'Invalid service data' }
    #swagger.responses[403] = { description: 'Business is not owned by the authenticated user' }
    #swagger.responses[404] = { description: 'Business not found' }
  */
  try {
    const { businessId } = req.params;

    const service = await createService(
      businessId,
      req.userId,
      req.body,
      req.file
    );

    res.status(201).json({
      success: true,
      message: "Service created successfully",
      data: service,
    });
  } catch (error) {
    next(error);
  }
};

export const getServicesController = async (req, res, next, publicOnly = false) => {
  try {
    const { businessId } = req.params;

    const services = await getServices(businessId, {
      publicOnly,
      userId: req.userId,
    });

    res.status(200).json({
      success: true,
      data: services,
    });
  } catch (error) {
    next(error);
  }
};

export const getServiceByIdController = async (req, res, next, publicOnly = false) => {
  try {
    const { businessId, serviceId } = req.params;

    const service = await getServiceById(businessId, serviceId, {
      publicOnly,
      userId: req.userId,
    });

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    res.status(200).json({
      success: true,
      data: service,
    });
  } catch (error) {
    next(error);
  }
};

export const updateServiceController = async (req, res, next) => {
  /*
    #swagger.tags = ['Services']
    #swagger.summary = 'Update a service for a business you own'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object', required: ['title'],
            properties: {
              title: { type: 'string', example: 'Website maintenance' },
              description: { type: 'string', example: 'Monthly support and maintenance' },
              image: { type: 'string', format: 'uri' },
              originalPrice: { type: 'number', example: 4999 },
              offerPrice: { type: 'number', example: 3999 }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Service updated successfully' }
    #swagger.responses[400] = { description: 'Invalid service data' }
    #swagger.responses[403] = { description: 'Business is not owned by the authenticated user' }
    #swagger.responses[404] = { description: 'Business or service not found' }
  */
  try {
    const { businessId, serviceId } = req.params;

    const service = await updateService(
      businessId,
      serviceId,
      req.userId,
      req.body,
      req.file
    );

    res.status(200).json({
      success: true,
      message: "Service updated successfully",
      data: service,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteServiceController = async (req, res, next) => {
  try {
    const { businessId, serviceId } = req.params;

    await deleteService(
      businessId,
      serviceId,
      req.userId
    );

    res.status(200).json({
      success: true,
      message: "Service deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
