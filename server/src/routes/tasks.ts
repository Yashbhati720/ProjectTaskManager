import { Router } from "express";
import { TaskStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { HttpError, parseBody } from "../http.js";
import { requireAuth } from "../middleware/auth.js";
import { requireProjectMember } from "../middleware/projectAccess.js";

export const tasksRouter = Router({ mergeParams: true });

tasksRouter.get("/", requireAuth, requireProjectMember, async (req, res, next) => {
  try {
    const tasks = await prisma.task.findMany({
      where: { projectId: req.projectContext!.projectId },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { updatedAt: "desc" }],
      include: {
        createdBy: { select: { id: true, email: true, name: true } },
        assignedTo: { select: { id: true, email: true, name: true } }
      }
    });
    res.json({ tasks });
  } catch (err) {
    next(err);
  }
});

const CreateTaskSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().max(2000).optional(),
  assignedToId: z.string().cuid().optional(),
  dueDate: z.string().datetime().optional()
});

tasksRouter.post("/", requireAuth, requireProjectMember, async (req, res, next) => {
  try {
    const body = parseBody(CreateTaskSchema, req.body);

    if (body.assignedToId) {
      const member = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId: req.projectContext!.projectId, userId: body.assignedToId } }
      });
      if (!member) throw new HttpError(400, "assignedToId must be a project member");
    }

    const task = await prisma.task.create({
      data: {
        projectId: req.projectContext!.projectId,
        title: body.title,
        description: body.description,
        assignedToId: body.assignedToId,
        dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
        createdById: req.user!.id
      }
    });
    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

const UpdateTaskSchema = z.object({
  title: z.string().min(2).max(200).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE", "BLOCKED"]).optional(),
  assignedToId: z.string().cuid().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional()
});

tasksRouter.patch("/:taskId", requireAuth, requireProjectMember, async (req, res, next) => {
  try {
    const body = parseBody(UpdateTaskSchema, req.body);
    const taskId = Array.isArray(req.params.taskId) ? req.params.taskId[0] : req.params.taskId;
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task || task.projectId !== req.projectContext!.projectId) throw new HttpError(404, "Task not found");

    // Members can only update tasks assigned to them (or tasks they created). Admins can update any task.
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: req.projectContext!.projectId, userId: req.user!.id } }
    });
    if (!membership) throw new HttpError(403, "Not a member");

    const isAdmin = membership.role === "ADMIN";
    const isOwnerOrAssignee = task.createdById === req.user!.id || task.assignedToId === req.user!.id;
    if (!isAdmin && !isOwnerOrAssignee) throw new HttpError(403, "Not allowed to update this task");

    if (body.assignedToId) {
      const member = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId: req.projectContext!.projectId, userId: body.assignedToId } }
      });
      if (!member) throw new HttpError(400, "assignedToId must be a project member");
    }

    const updated = await prisma.task.update({
      where: { id: task.id },
      data: {
        title: body.title,
        description: body.description,
        status: body.status ? TaskStatus[body.status] : undefined,
        assignedToId: body.assignedToId === null ? null : body.assignedToId,
        dueDate: body.dueDate === null ? null : body.dueDate ? new Date(body.dueDate) : undefined
      }
    });

    res.json({ task: updated });
  } catch (err) {
    next(err);
  }
});

tasksRouter.delete("/:taskId", requireAuth, requireProjectMember, async (req, res, next) => {
  try {
    const taskId = Array.isArray(req.params.taskId) ? req.params.taskId[0] : req.params.taskId;
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task || task.projectId !== req.projectContext!.projectId) throw new HttpError(404, "Task not found");

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: req.projectContext!.projectId, userId: req.user!.id } }
    });
    if (!membership) throw new HttpError(403, "Not a member");

    const isAdmin = membership.role === "ADMIN";
    const isCreator = task.createdById === req.user!.id;
    if (!isAdmin && !isCreator) throw new HttpError(403, "Only admins or creators can delete tasks");

    await prisma.task.delete({ where: { id: task.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

