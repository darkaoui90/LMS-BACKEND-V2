import express from "express";
import {
  getCourses,
  getCourseById,
  getCourseOutline,
  createCourse,
  updateCourse,
  publishCourse,
  unpublishCourse,
  archivedCourse,
} from "../controllers/courseController.js";
import { getModulesByCourse } from "../controllers/moduleController.js";
import { authenticate, authorize } from "../middlewares/Auth.js";
import { ownCourse } from "../middlewares/ownCourse.js";

const router = express.Router();

router.get("/", getCourses);

router.get("/:id", getCourseById);
router.get("/:courseId/outline", getCourseOutline);

router.get("/:courseId/modules", getModulesByCourse);

router.post("/", authenticate, authorize("admin", "trainer"), createCourse);

router.patch(
  "/:id",
  authenticate,
  authorize("trainer", "admin"),
  ownCourse,
  updateCourse,
);

router.patch(
  "/:id/publish",
  authenticate,
  authorize("admin", "trainer"),
  ownCourse,
  publishCourse,
);

router.patch(
  "/:id/unpublish",
  authenticate,
  authorize("admin", "trainer"),
  ownCourse,
  unpublishCourse,
);

router.patch(
  "/:id/archived",
  authenticate,
  authorize("admin", "trainer"),
  ownCourse,
  archivedCourse,
);

export default router;
