import express from "express";
import {
  markResourceViewed,
  completeModule,
  getCourseProgression,
  getResourceById,
} from "../controllers/progressionController.js";
import { authenticate, authorize } from "../middlewares/Auth.js";
import { requireActiveEnrollment } from "../middlewares/activeEnrollment.js";
import Progress from "../models/progress.js";
import Module from "../models/module.js";
import path from "node:path";

const router = express.Router();

router.get(
  "/resources/:resourceId/file",
  authenticate,
  authorize("learner"),
  requireActiveEnrollment("resource", "resourceId"),
  async (req, res, next) => {
    try {
      if (!req.resource.file?.filename) return res.status(404).json({ message: "File not found" });
      const modules = await Module.find({ course: req.course._id, status: "published" }).sort({ position: 1 });
      const index = modules.findIndex((item) => item.id === req.module.id);
      if (index < 0) return res.status(404).json({ message: "Module not found" });
      if (index > 0) {
        const progress = await Progress.findOne({ learner: req.user.id, course: req.course._id });
        const previousDone = progress?.completedModules.some((id) => id.toString() === modules[index - 1].id);
        if (!previousDone) return res.status(403).json({ message: "Complete the previous module first" });
      }
      const filePath = path.resolve("uploads", req.resource.file.filename);
      res.download(filePath, req.resource.file.originalName, (error) => { if (error && !res.headersSent) next(error); });
    } catch (error) { next(error); }
  },
);

router.get(
  "/courses/:courseId",
  authenticate,
  authorize("learner"),
  requireActiveEnrollment("course", "courseId"),
  getCourseProgression,
);

router.post(
  "/modules/:moduleId/complete",
  authenticate,
  authorize("learner"),
  requireActiveEnrollment("module", "moduleId"),
  completeModule,
);

router.get(
  "/resources/:resourceId/view",
  authenticate,
  authorize("learner"),
  requireActiveEnrollment("resource", "resourceId"),
  getResourceById
);

router.post(
  "/resources/:resourceId/complete",
  authenticate,
  authorize("learner"),
  requireActiveEnrollment("resource", "resourceId"),
  markResourceViewed,
);

export default router;
