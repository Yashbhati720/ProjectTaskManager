import { Router } from "express";
import { ProjectRole } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { HttpError, parseBody } from "../http.js";
import { requireAuth } from "../middleware/auth.js";
import { requireProjectAdmin, requireProjectMember } from "../middleware/projectAccess.js";

export const projectsRouter = Router();

projectsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const projects = await prisma.project.findMany({
      where: { members: { some: { userId: req.user!.id } } },
      orderBy: { updatedAt: "desc" },
      include: {
        members: { include: { user: { select: { id: true, email: true, name: true } } } }
      }
    });
    res.json({ projects });
  } catch (err) {
    next(err);
  }
});

const CreateProjectSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional()
});

projectsRouter.post("/", requireAuth, async (req, res, next) => {
  try {
    const body = parseBody(CreateProjectSchema, req.body);
    const project = await prisma.project.create({
      data: {
        name: body.name,
        description: body.description,
        members: { create: { userId: req.user!.id, role: ProjectRole.ADMIN } }
      }
    });
    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
});

projectsRouter.get("/:projectId", requireAuth, requireProjectMember, async (req, res, next) => {
  try {
    const project = await prisma.project.findUnique({
      where: { id: req.projectContext!.projectId },
      include: {
        members: { include: { user: { select: { id: true, email: true, name: true } } } }
      }
    });
    if (!project) throw new HttpError(404, "Project not found");
    res.json({ project });
  } catch (err) {
    next(err);
  }
});

const AddMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(["ADMIN", "MEMBER"]).optional()
});

projectsRouter.post(
  "/:projectId/members",
  requireAuth,
  requireProjectMember,
  requireProjectAdmin,
  async (req, res, next) => {
    try {
      const body = parseBody(AddMemberSchema, req.body);
      const user = await prisma.user.findUnique({ where: { email: body.email } });
      if (!user) throw new HttpError(404, "User not found");

      const existing = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId: req.projectContext!.projectId, userId: user.id } }
      });
      if (existing) throw new HttpError(409, "User is already a member");

      const membership = await prisma.projectMember.create({
        data: {
          projectId: req.projectContext!.projectId,
          userId: user.id,
          role: body.role === "ADMIN" ? ProjectRole.ADMIN : ProjectRole.MEMBER
        },
        include: { user: { select: { id: true, email: true, name: true } } }
      });

      res.status(201).json({ membership });
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.patch(
  "/:projectId/members/:userId",
  requireAuth,
  requireProjectMember,
  requireProjectAdmin,
  async (req, res, next) => {
    try {
      const Schema = z.object({ role: z.enum(["ADMIN", "MEMBER"]) });
      const body = parseBody(Schema, req.body);
      const memberUserId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;

      const membership = await prisma.projectMember.update({
        where: { projectId_userId: { projectId: req.projectContext!.projectId, userId: memberUserId } },
        data: { role: body.role === "ADMIN" ? ProjectRole.ADMIN : ProjectRole.MEMBER }
      });

      res.json({ membership });
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.delete(
  "/:projectId/members/:userId",
  requireAuth,
  requireProjectMember,
  requireProjectAdmin,
  async (req, res, next) => {
    try {
      const memberUserId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
      if (memberUserId === req.user!.id) throw new HttpError(400, "Admins cannot remove themselves");
      await prisma.projectMember.delete({
        where: { projectId_userId: { projectId: req.projectContext!.projectId, userId: memberUserId } }
      });
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

