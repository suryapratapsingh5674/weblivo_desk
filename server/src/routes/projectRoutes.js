import { Router } from 'express';
import * as projectController from '../controllers/projectController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  convertLeadSchema,
  createProjectSchema,
  listProjectsSchema,
  projectIdParamSchema,
  updateProjectSchema,
} from '../validators/projectValidator.js';

const router = Router();

router.use(protect);

router.get('/', validate(listProjectsSchema), projectController.listProjects);
router.post('/', validate(createProjectSchema), projectController.createProject);
router.post(
  '/convert-lead/:leadId',
  validate(convertLeadSchema),
  projectController.convertLeadToProject
);
router.get('/:id', validate(projectIdParamSchema), projectController.getProjectById);
router.patch('/:id', validate(updateProjectSchema), projectController.updateProject);
router.delete('/:id', validate(projectIdParamSchema), projectController.deleteProject);

export default router;
