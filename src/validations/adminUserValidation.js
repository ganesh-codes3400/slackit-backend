import Joi from "joi";

export const listUsersQuerySchema = Joi.object({
  search: Joi.string().trim().min(3).max(100).allow(""),
  status: Joi.string().valid("ALL", "ACTIVE", "BLOCKED", "INACTIVE").default("ALL"),
  role: Joi.string().valid("ALL", "USER", "BUSINESS", "INSTRUCTOR", "ADMIN").default("ALL"),
  page: Joi.number().integer().min(1).max(50).default(1),
  limit: Joi.number().integer().min(5).max(100).default(20),
  cursor: Joi.string().max(512),
}).unknown(false);

export const updateUserStatusBodySchema = Joi.object({
  blocked: Joi.boolean().required(),
  reason: Joi.string().trim().max(1000).allow(""),
}).unknown(false);

export const createUserExportBodySchema = Joi.object({
  search: Joi.string().trim().min(3).max(100).allow("").default(""),
  status: Joi.string().valid("ALL", "ACTIVE", "BLOCKED", "INACTIVE").default("ALL"),
  role: Joi.string().valid("ALL", "USER", "BUSINESS", "INSTRUCTOR", "ADMIN").default("ALL"),
}).unknown(false);