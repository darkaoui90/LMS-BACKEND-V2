import Resource from "../models/resource.js";
import Module from "../models/module.js";
import Course from "../models/course.js";
import Enrollment from "../models/Enrollment.js";
import Progress from "../models/progress.js";

export async function getResourcesByModule(req, res, next) {
    try {
        const module = await Module.findById(req.params.moduleId);
        if (!module) return res.status(404).json({ message: "Module not found" });
        const course = await Course.findById(module.course);
        if (!course) return res.status(404).json({ message: "Course not found" });
        if (req.user.role === "learner") {
            const enrollment = await Enrollment.findOne({ learner: req.user.id, course: course._id, status: "active" });
            if (!enrollment || module.status !== "published" || course.status !== "published") return res.status(403).json({ message: "Active enrollment required" });
            const modules = await Module.find({ course: course._id, status: "published" }).sort({ position: 1 });
            const index = modules.findIndex((item) => item.id === module.id);
            if (index > 0) {
                const progress = await Progress.findOne({ learner: req.user.id, course: course._id });
                if (!progress?.completedModules.some((id) => id.toString() === modules[index - 1].id)) return res.status(403).json({ message: "Complete the previous module first" });
            }
        } else if (req.user.role !== "admin" && course.trainer.toString() !== req.user.id) {
            return res.status(403).json({ message: "Access denied" });
        }
        const filter = { module: module._id };
        if (req.user.role === "learner") filter.status = "published";
        const resources = await Resource.find(filter).sort({ position: 1 });

        res.status(200).json({
            success: true,
            data: {
                resources
            }
        })
    } catch (error) {
        next(error);
    }
}

export async function createResource(req, res, next) {
    try {
        const { title, type, content, url, description, position } = req.body
        const fileData = req.file
            ? {
                originalName: req.file.originalname,
                filename: req.file.filename,
                path: req.file.path,
                size: req.file.size,
                mimetype: req.file.mimetype
            }
            : undefined

        const resource = await Resource.create({
            title, type, content, url, description, position, file:fileData,
            module: req.module._id,
            status: "draft"
        })

        res.status(201).json({
            success: true,
            message: "Resource created successfully",
            data: {
                resource
            }
        })
    }
    catch (error) {
        next(error)
    }
}

export async function updateResource(req, res, next) {
    try {
        const resource = req.resource
        const { title, type, content, url, description, position, status }
            = req.body
        if (title !== undefined) { resource.title = title }
        if (type !== undefined) resource.type = type
        if (content !== undefined) resource.content = content
        if (url !== undefined) resource.url = url
        if (description !== undefined) resource.description = description
        if (position !== undefined) resource.position = position

        await resource.save()
        res.status(200).json({
            success: true,
            message: "resource updated",
            data: {
                resource
            }
        })
    }
    catch (error) {
        next(error)
    }
}
export async function publishResource(req, res, next) {
    try {
        const resource = req.resource
        resource.status = "published"
        await resource.save()
        res.status(200).json({
            success: true,
            message: "resource has been published",
            data: {
                resource
            }
        })

    }
    catch (error) {
        next(error)
    }
}
