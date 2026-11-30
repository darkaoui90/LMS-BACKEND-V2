import express from "express"
import { authenticate, authorize } from "../middlewares/Auth.js";
import { getCourseLearners, getTrainerCourses, getTrainerStatistics } from "../controllers/trainerController.js";
import {ownCourse} from "../middlewares/ownCourse.js";
import Module from "../models/module.js";

const router = express.Router()


router.get("/Courses",authenticate,authorize("admin","trainer"),getTrainerCourses)
router.get("/courses/:courseId/modules", authenticate, authorize("admin", "trainer"), ownCourse, async (req, res, next) => {
  try {
    const modules = await Module.find({ course: req.course._id }).sort({ position: 1 });
    res.json({ success: true, data: { modules } });
  } catch (error) { next(error); }
});
router.get("/courses/:courseId/learners",authenticate,authorize("admin","trainer"),ownCourse,getCourseLearners)
router.get("/statistics",authenticate,authorize("trainer"),getTrainerStatistics);

export default router;
