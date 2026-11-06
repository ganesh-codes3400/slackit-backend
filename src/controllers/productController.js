import {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
} from "../services/productService.js";

export const createProductController = async (req, res, next) => {
  /*
    #swagger.tags = ['Products']
    #swagger.summary = 'Create a product for a business you own'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['title'],
            properties: {
              title: { type: 'string', example: 'Website design package' },
              description: { type: 'string', example: 'Responsive business website design' },
              image: { type: 'string', format: 'uri', example: 'https://example.com/product.png' },
              originalPrice: { type: 'number', example: 9999 },
              offerPrice: { type: 'number', example: 7999 }
            }
          }
        }
      }
    }
    #swagger.responses[201] = { description: 'Product created successfully' }
    #swagger.responses[400] = { description: 'Invalid product data' }
    #swagger.responses[403] = { description: 'Business is not owned by the authenticated user' }
    #swagger.responses[404] = { description: 'Business not found' }
  */
  try {
    const { businessId } = req.params;

    const product = await createProduct(
      businessId,
      req.userId,
      req.body,
      req.file
    );

    res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const getProductsController = async (req, res, next, publicOnly = false) => {
  try {
    const { businessId } = req.params;

    const products = await getProducts(businessId, {
      publicOnly,
      userId: req.userId,
    });

    res.status(200).json({
      success: true,
      data: products,
    });
  } catch (error) {
    next(error);
  }
};

export const getProductByIdController = async (req, res, next, publicOnly = false) => {
  try {
    const { businessId, productId } = req.params;

    const product = await getProductById(businessId, productId, {
      publicOnly,
      userId: req.userId,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProductController = async (req, res, next) => {
  /*
    #swagger.tags = ['Products']
    #swagger.summary = 'Update a product for a business you own'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['title'],
            properties: {
              title: { type: 'string', example: 'Website design package' },
              description: { type: 'string', example: 'Responsive business website design' },
              image: { type: 'string', format: 'uri', example: 'https://example.com/product.png' },
              originalPrice: { type: 'number', example: 9999 },
              offerPrice: { type: 'number', example: 7999 }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Product updated successfully' }
    #swagger.responses[400] = { description: 'Invalid product data' }
    #swagger.responses[403] = { description: 'Business is not owned by the authenticated user' }
    #swagger.responses[404] = { description: 'Business or product not found' }
  */
  try {
    const { businessId, productId } = req.params;

    const product = await updateProduct(
      businessId,
      productId,
      req.userId,
      req.body,
      req.file
    );

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteProductController = async (req, res, next) => {
  try {
    const { businessId, productId } = req.params;

    await deleteProduct(
      businessId,
      productId,
      req.userId
    );

    res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
