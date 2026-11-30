import request from "supertest";
import mongoose from "mongoose";
import { unlink } from "node:fs/promises";
import path from "node:path";
import app from "../src/app.js";
import { connectDB } from "../src/config/database.js";
import User from "../src/models/User.js";
import Course from "../src/models/course.js";
import Module from "../src/models/module.js";
import Resource from "../src/models/resource.js";
import Enrollment from "../src/models/Enrollment.js";
import Progress from "../src/models/progress.js";
import { createToken, hashPassword } from "../src/utils/jwtHelper.js";

let trainer;
let learner;
let course;
let firstModule;
let secondModule;
let resource;

beforeAll(async () => {
  await connectDB();
  const password = await hashPassword("TestPassword123!");
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  trainer = await User.create({ name: "V2 Trainer", email: `v2_trainer_${suffix}@test.com`, password, role: "trainer" });
  learner = await User.create({ name: "V2 Learner", email: `v2_learner_${suffix}@test.com`, password, role: "learner" });
  course = await Course.create({ title: "V2 Flow", description: "End to end course", objectives: ["Learn"], prerequisites: ["Basic computer skills"], level: "beginner", category: "V2 Flow", estimatedDuration: 20, trainer: trainer._id, status: "published" });
  firstModule = await Module.create({ title: "First", description: "First module", position: 1, estimatedDuration: 10, status: "published", course: course._id });
  secondModule = await Module.create({ title: "Second", description: "Second module", position: 2, estimatedDuration: 10, status: "published", course: course._id });
});

test("learner enrolls, views an uploaded file, completes a module, and unlocks the next", async () => {
  const trainerAuth = `Bearer ${createToken(trainer)}`;
  const learnerAuth = `Bearer ${createToken(learner)}`;

  const upload = await request(app)
    .post(`/api/resources/modules/${firstModule.id}`)
    .set("Authorization", trainerAuth)
    .field("title", "Handout")
    .field("type", "pdf")
    .field("position", "1")
    .attach("file", Buffer.from("%PDF-1.1\n% test file"), "handout.pdf");
  expect(upload.statusCode).toBe(201);
  resource = upload.body.data.resource;
  expect(resource.file.filename).toBeTruthy();

  const publish = await request(app).patch(`/api/resources/${resource._id}/published`).set("Authorization", trainerAuth);
  expect(publish.statusCode).toBe(200);

  const outline = await request(app).get(`/api/courses/${course.id}/outline`);
  expect(outline.statusCode).toBe(200);
  expect(outline.body.data.modules[0].resources).toEqual([{ title: "Handout", type: "pdf" }]);
  expect(JSON.stringify(outline.body)).not.toContain(resource.file.filename);
  const detail = await request(app).get(`/api/courses/${course.id}`);
  expect(detail.body.data.course.trainerName).toBe("V2 Trainer");
  expect(detail.body.data.course.prerequisites).toEqual(["Basic computer skills"]);

  const noAccess = await request(app).get(`/api/progress/resources/${resource._id}/file`).set("Authorization", learnerAuth);
  expect(noAccess.statusCode).toBe(403);

  const enrollment = await request(app).post(`/api/enrollments/courses/${course.id}/enroll`).set("Authorization", learnerAuth);
  expect(enrollment.statusCode).toBe(201);
  const duplicate = await request(app).post(`/api/enrollments/courses/${course.id}/enroll`).set("Authorization", learnerAuth);
  expect(duplicate.statusCode).toBe(409);

  const start = await request(app).get(`/api/progress/courses/${course.id}`).set("Authorization", learnerAuth);
  expect(start.statusCode).toBe(200);
  expect(start.body.data.percent).toBe(0);
  expect(start.body.data.modules.map((item) => item.status)).toEqual(["accessible", "locked"]);

  const locked = await request(app).get(`/api/modules/${secondModule.id}/resources`).set("Authorization", learnerAuth);
  expect(locked.statusCode).toBe(403);

  const file = await request(app).get(`/api/progress/resources/${resource._id}/file`).set("Authorization", learnerAuth);
  expect(file.statusCode).toBe(200);
  expect(file.headers["content-disposition"]).toContain("handout.pdf");

  const view = await request(app).get(`/api/progress/resources/${resource._id}/view`).set("Authorization", learnerAuth);
  expect(view.statusCode).toBe(200);
  const mark = await request(app).post(`/api/progress/resources/${resource._id}/complete`).set("Authorization", learnerAuth);
  expect(mark.statusCode).toBe(200);
  const complete = await request(app).post(`/api/progress/modules/${firstModule.id}/complete`).set("Authorization", learnerAuth);
  expect(complete.statusCode).toBe(200);

  const updated = await request(app).get(`/api/progress/courses/${course.id}`).set("Authorization", learnerAuth);
  expect(updated.body.data.percent).toBe(50);
  expect(updated.body.data.modules.map((item) => item.status)).toEqual(["done", "accessible"]);
  const unlocked = await request(app).get(`/api/modules/${secondModule.id}/resources`).set("Authorization", learnerAuth);
  expect(unlocked.statusCode).toBe(200);
});

afterAll(async () => {
  if (resource?.file?.filename) await unlink(path.resolve("uploads", resource.file.filename)).catch(() => {});
  if (course) {
    await Progress.deleteMany({ course: course._id });
    await Enrollment.deleteMany({ course: course._id });
    await Resource.deleteMany({ module: { $in: [firstModule?._id, secondModule?._id] } });
    await Module.deleteMany({ course: course._id });
    await Course.findByIdAndDelete(course._id);
  }
  if (trainer || learner) await User.deleteMany({ _id: { $in: [trainer?._id, learner?._id].filter(Boolean) } });
  await mongoose.connection.close();
});
