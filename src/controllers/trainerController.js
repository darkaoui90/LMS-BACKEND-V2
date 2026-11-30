import Course from "../models/course.js";
import Enrollment from "../models/Enrollment.js";
import Progress from "../models/progress.js";
import { getTrainerStatistics as fetchTrainerStatistics } from "../services/email/trainerStatisticsService.js";


export async function getTrainerCourses(req, res, next) {
    try {
        let filter = {};

        if (req.user.role !== "admin") {
            filter = { trainer: req.user.id };
        }
        const courses = await Course.find(filter).sort({
            createdAt: -1
        })
        res.status(200).json({
            success: true,
            data: {
                count: courses.length,
                courses
            }

        })


    } catch (error) {
        next(error)
    }
}

export async function getCourseLearners(req, res, next) {
    try {
        const { courseId } = req.params;

        const enrollments = await Enrollment.find({
            course: courseId,
            status: { $in: ["active", "completed"] },
        })
            .populate("learner", "name email")
            .sort({ enrolledAt: -1 });

        const progress = await Progress.find({ course: courseId }).select("enrollment percent");
        const percentByEnrollment = new Map(progress.map((item) => [item.enrollment.toString(), item.percent]));
        const learners = enrollments.map((item) => ({
            ...item.toObject(),
            progressPercent: percentByEnrollment.get(item._id.toString()) || 0,
        }));

        res.status(200).json({
            success: true,
            data: {
                count: enrollments.length,
                learners
            }
        });
    } catch (error) {
        next(error);
    }
}

export async function getTrainerStatistics(req, res, next) {
  try {
    const statistics = await fetchTrainerStatistics(req.user.id);

    return res.status(200).json({
      success: true,
      data: statistics,
    });
  } catch (error) {
    next(error);
  }
}

