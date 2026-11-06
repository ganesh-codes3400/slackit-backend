import express from "express";
import {
  exportAdminAuditEventsController,
  getAdminAuditEventController,
  getAdminAuditEventsController,
} from "../controllers/adminAuditController.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { captureAdminAuditEvent } from "../middlewares/adminAudit.js";
import { ROLES } from "../utils/constants.js";

const router = express.Router();
router.use(
  authenticate,
  authorize(ROLES.ADMIN),
  captureAdminAuditEvent,
);

router.get(
  "/export.csv",
  /*
    #swagger.tags = ['Admin Audit Log']
    #swagger.summary = 'Export filtered administrator audit events as CSV'
    #swagger.description = 'CSV cells are escaped against spreadsheet formula injection. Events are immutable snapshots of successful administrator actions recorded after audit logging is enabled.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['search'] = { in: 'query', type: 'string', maxLength: 100 }
    #swagger.parameters['category'] = { in: 'query', type: 'string', maxLength: 80 }
    #swagger.parameters['action'] = { in: 'query', type: 'string', maxLength: 100 }
    #swagger.parameters['severity'] = { in: 'query', type: 'string', enum: ['Info', 'Warning', 'Critical'] }
    #swagger.parameters['actorId'] = { in: 'query', type: 'string', maxLength: 64 }
    #swagger.parameters['from'] = { in: 'query', type: 'string', format: 'date' }
    #swagger.parameters['to'] = { in: 'query', type: 'string', format: 'date' }
    #swagger.responses[200] = { description: 'CSV download' }
    #swagger.responses[400] = { description: 'Invalid filters' }
  */
  exportAdminAuditEventsController,
);

router.get(
  "/",
  /*
    #swagger.tags = ['Admin Audit Log']
    #swagger.summary = 'List and filter administrator audit events'
    #swagger.description = 'Returns persisted admin actions in reverse chronological order, matching summary counts, and available category/action/actor filters. Historical demo entries are not imported.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['search'] = { in: 'query', type: 'string', maxLength: 100 }
    #swagger.parameters['category'] = { in: 'query', type: 'string', maxLength: 80 }
    #swagger.parameters['action'] = { in: 'query', type: 'string', maxLength: 100 }
    #swagger.parameters['severity'] = { in: 'query', type: 'string', enum: ['Info', 'Warning', 'Critical'] }
    #swagger.parameters['actorId'] = { in: 'query', type: 'string', maxLength: 64 }
    #swagger.parameters['from'] = { in: 'query', type: 'string', format: 'date' }
    #swagger.parameters['to'] = { in: 'query', type: 'string', format: 'date' }
    #swagger.parameters['page'] = { in: 'query', type: 'integer', minimum: 1, default: 1 }
    #swagger.parameters['limit'] = { in: 'query', type: 'integer', minimum: 1, maximum: 100, default: 8 }
    #swagger.responses[200] = { description: 'Audit events, pagination, summary stats, and filter options' }
    #swagger.responses[400] = { description: 'Invalid filters' }
    #swagger.responses[401] = { description: 'Authentication required' }
    #swagger.responses[403] = { description: 'Admin access required' }
  */
  getAdminAuditEventsController,
);

router.get(
  "/:id",
  /*
    #swagger.tags = ['Admin Audit Log']
    #swagger.summary = 'Get one administrator audit event'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Audit event with actor, target, request metadata, and timestamp' }
    #swagger.responses[404] = { description: 'Audit event not found' }
  */
  getAdminAuditEventController,
);

export default router;
