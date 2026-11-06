import * as addressService from '../services/addressService.js';

export const listAddresses = async (req, res, next) => {
  try {
    return res.status(200).json({ success: true, data: await addressService.listAddresses(req.userId) });
  } catch (error) {
    next(error);
  }
};

export const getAddress = async (req, res, next) => {
  try {
    const address = await addressService.getAddress(req.userId, req.params.id);
    if (!address) return res.status(404).json({ success: false, message: 'Address not found' });
    return res.status(200).json({ success: true, data: address });
  } catch (error) {
    next(error);
  }
};

export const createAddress = async (req, res, next) => {
  /*
    #swagger.tags = ['Addresses']
    #swagger.summary = 'Create a delivery or billing address for the authenticated user'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['lastName', 'addressLine1', 'city', 'state', 'pincode'],
            properties: {
              firstName: { type: 'string', example: 'Ganesh' },
              lastName: { type: 'string', example: 'Rayala' },
              company: { type: 'string', example: 'SlackIt' },
              fullName: { type: 'string', description: 'Optional compatibility field; use firstName and lastName for the checkout form.' },
              phone: { type: 'string', example: '+919876543210' },
              addressLine1: { type: 'string', example: '12 MG Road' },
              addressLine2: { type: 'string', example: 'Apartment 4B' },
              city: { type: 'string', example: 'Hyderabad' },
              state: { type: 'string', example: 'Telangana' },
              country: { type: 'string', enum: ['India'], default: 'India', example: 'India' },
              pincode: { type: 'string', example: '500001' },
              isDefault: { type: 'boolean', default: false, example: true }
            }
          }
        }
      }
    }
    #swagger.responses[201] = { description: 'Address created; country is India and the first address is default automatically' }
    #swagger.responses[400] = { description: 'Invalid address data' }
  */
  try {
    const address = await addressService.createAddress(req.userId, req.body);
    return res.status(201).json({ success: true, message: 'Address created successfully', data: address });
  } catch (error) {
    next(error);
  }
};

export const updateAddress = async (req, res, next) => {
  /*
    #swagger.tags = ['Addresses']
    #swagger.summary = 'Update an address owned by the authenticated user'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              firstName: { type: 'string', example: 'Ganesh' },
              lastName: { type: 'string', example: 'Rayala' },
              company: { type: 'string', example: 'SlackIt' },
              fullName: { type: 'string', example: 'Ganesh Rayala' },
              phone: { type: 'string', example: '+919876543210' },
              addressLine1: { type: 'string', example: '12 MG Road' },
              addressLine2: { type: 'string', example: 'Apartment 4B' },
              city: { type: 'string', example: 'Hyderabad' },
              state: { type: 'string', example: 'Telangana' },
              country: { type: 'string', enum: ['India'], example: 'India' },
              pincode: { type: 'string', example: '500001' },
              isDefault: { type: 'boolean', example: true }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Address updated' }
    #swagger.responses[404] = { description: 'Address not found for this user' }
  */
  try {
    const address = await addressService.updateAddress(req.userId, req.params.id, req.body);
    if (!address) return res.status(404).json({ success: false, message: 'Address not found' });
    return res.status(200).json({ success: true, message: 'Address updated successfully', data: address });
  } catch (error) {
    next(error);
  }
};

export const setDefaultAddress = async (req, res, next) => {
  try {
    const address = await addressService.setDefaultAddress(req.userId, req.params.id);
    if (!address) return res.status(404).json({ success: false, message: 'Address not found' });
    return res.status(200).json({ success: true, message: 'Default address updated', data: address });
  } catch (error) {
    next(error);
  }
};

export const deleteAddress = async (req, res, next) => {
  try {
    const deleted = await addressService.deleteAddress(req.userId, req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Address not found' });
    return res.status(200).json({ success: true, message: 'Address deleted successfully' });
  } catch (error) {
    next(error);
  }
};