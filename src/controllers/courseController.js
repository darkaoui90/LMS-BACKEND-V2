import mongoose from "mongoose";
import Course from "../models/course.js";
import Enrollment from "../models/Enrollment.js";
import User from "../models/User.js";
import Module from "../models/module.js";
import Resource from "../models/resource.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";

export async function getCourses(req, res, next) {
    try {
        const { category, level, keyword, sort } = req.query;

        const filter = {
            status: "published"
        };

        if (category) {
            filter.category = category;
        }

        if (level) {
            filter.level = level;
        }

        if (keyword) {
            const safeKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
                { title: { $regex: safeKeyword, $options: "i" } },
                { description: { $regex: safeKeyword, $options: "i" } },
                { category: { $regex: safeKeyword, $options: "i" } }
            ];
        }

        const sortOptions = {
            createdAt: { createdAt: 1 },
            "-createdAt": { createdAt: -1 },
            publishedAt: { publishedAt: 1 },
            "-publishedAt": { publishedAt: -1 }
        };

        const sortOrder = sortOptions[sort] || { createdAt: -1 };

        const courses = await Course.find(filter).sort(sortOrder);
        if (sort === "popular" && courses.length > 0) {
            const counts = await Enrollment.aggregate([
                { $match: { course: { $in: courses.map((course) => course._id) }, status: { $in: ["active", "completed"] } } },
                { $group: { _id: "$course", count: { $sum: 1 } } }
            ]);
            const countByCourse = new Map(counts.map((item) => [item._id.toString(), item.count]));
            courses.sort((a, b) => (countByCourse.get(b.id) || 0) - (countByCourse.get(a.id) || 0));
        }

        res.status(200).json({
            success : true,
            data : {
                courses
            }
        });
    } catch (error) {
        next(error);
    }
}

export async function getCourseById(req, res, next) {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return next(new ValidationError("Invalid course ID"));
        }

        const course = await Course.findOne({
            _id: req.params.id,
            status: "published"
        });

        if (!course) {
            return next(new NotFoundError("Course not found"));
        }

        const trainer = await User.findById(course.trainer).select("name");

        res.status(200).json({
            success: true,
            data: {
                course: { ...course.toObject(), trainerName: trainer?.name || "EduLearn trainer" }
            }
        });
    } catch (error) {
        next(error);
    }
}

export async function getCourseOutline(req, res, next) {
    try {
        const { courseId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(courseId)) return next(new ValidationError("Invalid course ID"));
        const course = await Course.findOne({ _id: courseId, status: "published" });
        if (!course) return next(new NotFoundError("Course not found"));
        const modules = await Module.find({ course: courseId, status: "published" }).sort({ position: 1 });
        const resources = await Resource.find({ module: { $in: modules.map((item) => item._id) }, status: "published" }).select("module title type position").sort({ position: 1 });
        res.json({ success: true, data: { modules: modules.map((module) => ({
            ...module.toObject(),
            resources: resources.filter((item) => item.module.toString() === module.id).map((item) => ({ title: item.title, type: item.type }))
        })) } });
    } catch (error) { next(error); }
}

export async function createCourse(req, res, next) {
    try {
        console.log("authenticated user", req.user);
        const {
            title,
            description,
            objectives,
            prerequisites,
            level,
            category,
            estimatedDuration
        } = req.body

        const course = await Course.create({
            title,
            description,
            objectives,
            prerequisites,
            level,
            category,
            estimatedDuration,
            trainer: req.user.id,
            status: "draft"
        });
        res.status(201).json({
            success: true,
            message: "course created successfully",
            data: {
                course
            }
        })
    }
    catch (error) {
        next(error)
    }
}

export async function updateCourse(req, res, next) {
    try {
        const { title,
            description,
            objectives,
            prerequisites,
            level,
            category,
            estimatedDuration
        } = req.body
        const course = req.course;

        if (title !== undefined) { course.title = title };
        if (description !== undefined) { course.description = description };
        if (objectives !== undefined) course.objectives = objectives;
        if (prerequisites !== undefined) course.prerequisites = prerequisites;
        if (level !== undefined) course.level = level;
        if (category !== undefined) course.category = category;
        if (estimatedDuration !== undefined) {
            course.estimatedDuration = estimatedDuration;
        }

        await course.save();
        res.status(200).json({
            success: true,
            message: "Course updated successfully",
            data: {
                course
            }
        });

    }
    catch (error) {
        next(error)
    }
}

export async function publishCourse(req, res, next) {
    try {
        const course = req.course;
        course.status = "published";
        course.publishedAt = new Date();

        await course.save();

        res.status(200).json({
            success: true,
            message: "Course published successfully",
            data: {
                course
            }
        })
    }
    catch (error) {
        next(error)
    }
}

export async function unpublishCourse(req, res, next) {
    try {
        const course = req.course;

        course.status = "draft";
        course.publishedAt = null;

        await course.save();

        res.status(200).json({
            success: true,
            message: "Course unpublished successfully",
            data: {
                course
            }
        });
    } catch (error) {
        next(error);
    }
}

export async function archivedCourse(req, res, next) {
    try {
        const course = req.course;

        course.status = "archived";
        course.publishedAt = null;

        await course.save();

        res.status(200).json({
            success: true,
            message: "Course archived successfully",
            data: {
                course
            }
        });
    }
    catch (error) {
        next(error)
    }
}
